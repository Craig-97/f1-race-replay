# Live landing hero

Status: Approved
Branch: `feature/live-landing-hero`

## Why

`/` is the portfolio's front door, and after its first two seconds it is static apart from card
hovers. This makes it show what the app does straight away. The latest race's opening lap plays
on a large circuit, with team-coloured cars and a top-5 tower that reorders as they overtake. On
every load, a lights-out intro starts it. Clicking a race card also moves its
circuit into the race page's hero in one continuous motion.

## Scope

In:

- A new hero at the top of `/`: the latest finished race's opening lap looping on a large track
  map, a top-5 timing tower with spring reorders, the lap counter and race clock, a pause control,
  the headline "Rewatch every Grand Prix" and a "Watch full replay" link. The season calendar sits
  below it.
- A lights-out intro on every full load of `/`: five lights come on and go out, the headline
  launches and the cars leave the grid. Under 3 seconds, skippable, silent, never blocking.
- A small, cached excerpt of the race (the opening lap only), built on the server from the
  existing replay timeline and sent as a prop. The full timeline is never sent to `/`.
- Fallback to today's `LatestRaceHero` layout when there is no excerpt.
- Card-to-race-page circuit morph: a calendar card's circuit outline turns into the race page
  hero's outline, with React `<ViewTransition>`.
- A server change on the race page so a hover prefetch renders only the hero. This is what lets
  the morph run, and it keeps prefetches off OpenF1.

Out (not this time):

- A scroll-driven showcase, a championship battle chart, card tilt, number counters, a ticker
  (decision 7).
- Sound on `/` (see Decisions: the intro is silent).
- A reverse morph (race page back to the card) or directional page slides.
- Any change to the replay page itself.

## How it works

### `/` with an excerpt (normal case)

Top to bottom:

1. **Live hero** (`LiveRaceHero`, new, Server Component in `src/components/home`). It is a
   `panel`-style rounded section like today's `LatestRaceHero`, with the winner's team-colour glow
   behind the map (the same radial gradient). It contains:
   - **Text column:** the eyebrow `Latest race · {race.name}`, the headline
     `<h1>Rewatch every Grand Prix</h1>` (`font-display`, bold italic uppercase, `text-4xl
sm:text-6xl`, `text-balance`), the sub copy `Every car on track and the running order, lap by
lap. Here's the start of the {race name}.` (Decision 10), a meta line (local date,
     circuit, country: the same format as `LatestRaceHero`), `WinnerTag` (`size="lg"`), and the
     primary link `Watch full replay` (`PrefetchReplayLink`, `buttonVariants({ variant: 'primary',
size: 'lg' })`, `PlayIcon`) to `ROUTES.replay(year, slug)`.
   - **Preview stage** (`ReplayPreview`, new, client, in `src/components/replay`, exported from the
     replay barrel). From top to bottom:
     - A status row with `LapCounter` ("Lap 1 / 57") and `RaceClock` ("Lights out in 0:03", then
       "0:41"). Both are reused unchanged.
     - The track map: `TrackMap` reused, with every car as a `CarMarker`. `TrackMap` gains an
       optional `className` so the preview can size it.
     - The pause button, in the map's bottom right on phones and bottom left from 768px.
     - When the race's `positionQuality` is `'approximate'`, the replay's existing note sits under
       the map: "Approximate positions: this race's tracking data is limited." (the same
       text and style as `ReplayMap`; Decision 13).
     - `PreviewTower`: the top five of the running order. Each row shows the position, the team
       dot (solid, or a ring for the team's second car, as in `TowerRow`), the surname (or the
       code when it doesn't fit, using `useFitsWidth` as `TowerRow` does), and places gained or
       lost since the grid (`+3` in `text-gain`, `−2` in `text-loss`, nothing when level; Decision
       14). The chip has screen-reader text such as "up 3 places from the grid".
2. **Season calendar** (`SeasonCalendar`, unchanged apart from a heading level): `{year} Season`
   as an `<h2>` on `/` (it stays `<h1>` on `/races/[year]`), the intro line, `SeasonTabs`, then
   the cards. The `hero` slot is not used on this path.

**Desktop (≥ 1024px):** the hero is a two-column grid,
`grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]`, text on the left. The preview stage is on the
right: the status row on top, the map and the tower (`w-48`) side by side, the tower to the right
of the map as on the replay page, and the pause button in the map's bottom-left corner. The map is
about `h-[28rem]`. **768-1023px:** the text sits above, and the stage below keeps the map and tower
side by side. **Phones (375px):** one column in this order: eyebrow, headline, sub copy,
`Watch full replay`, then the stage (status row, full-width map, then the tower as five compact
rows), then the meta line and winner. The link stays on the first screen at 375×667, as
`LatestRaceHero` already ensures. Nothing scrolls sideways, and text wraps rather than truncating.

**Playback:** after hydration (or at the intro's lights out, see below), the preview plays the
opening lap at 5× (Decision 9) from the grid. When the excerpt ends (the leader has started
lap 2), it loops: the stage fades out, goes back to the grid, fades in, holds for 1 s and goes
again. It never stops by itself, and it never shows the replay's "Replay from start" state.

**Pause control (WCAG 2.2.2):** an icon-only `Button` (`variant="secondary"`, 44×44) using
`PauseIcon` / `PlayIcon`, with the icon swap from `PlayPauseButton` (`PLAY_ICON_SPRING`). Its
`aria-label` is `Pause preview` / `Play preview`. It has no `aria-pressed`: the label change
says the state. A pause by the
visitor holds through scrolling away, tab switches and route changes; only pressing the button
again resumes. Enter and Space work, and the focus ring is visible.

**Automatic pauses:** the preview also pauses, without changing the button, when:

- the hero is less than 20% in view (Motion `inView`),
- the tab is hidden (`useReplayClock` already pauses on `visibilitychange`, and the preview
  resumes when the tab is visible again),
- the route is hidden: Next keeps `/` alive inside `Activity` when you navigate away, and hiding
  runs effect cleanups, so the frame loop stops. When `/` is shown again, it resumes where it was.

**Reduced motion:** no intro and no autoplay. The preview shows a still frame 20 s after lights
out, with the cars strung out and the tower showing the order at that moment. The button reads
`Play preview`. Pressing it plays the loop, as the full replay does under reduced motion.

**Keyboard order in the hero:** `Skip intro` (only while the intro runs), `Watch full replay`,
then the pause button. The tower rows are plain list items (`<ol aria-label="Top five">`), not
buttons, so they add no tab stops. The map keeps `TrackMap`'s `role="img"` label. A visually
hidden line on the stage says "Preview of the opening lap of the {year} {race name}".

### The intro (every full load of `/`)

1. No inline script and no storage (Decisions 22 and 23). A small client store (`src/state/intro`:
   `play | done | none`) drives `data-intro` on a wrapper round the hero (`IntroScope`). The server
   and hydration always read `play`; it only changes in the browser. `IntroTracker`, mounted in
   the root layout, drops the intro whenever the pathname isn't `/`.
2. With `data-intro="play"`, CSS keyframes in `motion.css` run from first paint, without waiting
   for hydration (the convention for anything that plays on load):
   - The gantry (`IntroLights`, a new Server Component in `src/components/replay`, beside
     `StartLights` and built from its `BAR_CLASS` / `HOUSING_CLASS` and `StartLightsLamp`'s
     `LAMP_CLASS` / `CORE_CLASS` / `GLOW_CLASS`) sits over the top of the map. It is hidden
     unless the intro is playing.
   - The five columns light in turn, go out together, and the gantry leaves (timings under
     Motion).
   - The headline launches at lights out.
   - At lights out, the preview starts playing from lights out on the grid, so the cars leave the
     grid at the same moment. The client finds that moment with `document.getAnimations()`, by
     the lights-out animation's `finished` promise, whether hydration lands before or after it. A
     rejected promise (the animation was cancelled) counts as done.
   - When the gantry's exit ends, the client sets `data-intro="done"`.
3. Nothing waits for the intro. The eyebrow, sub copy, link, header and calendar render and work
   at once. The gantry has `pointer-events: none` apart from `Skip intro`. The intro adds no
   layout shift: the gantry is absolutely positioned and the headline only moves by `transform`.
4. **Skip:** a small `Skip intro` button (ghost, shown at the top right of the stage, 44px target,
   visible only while `data-intro="play"`, first in the hero's DOM order so it is the first tab
   stop) or `Escape` ends the intro at once. It sets `data-intro="done"`,
   which removes the animations so everything is in its end state, and the preview starts from
   lights out. If focus was on `Skip intro`, it moves to the pause button.
5. Every reload or full load plays it again. Arriving at `/` by an in-app link: no intro
   (Decision 11), so the hero uses the normal CSS `entrance` and the cars start at hydration.
   Leaving `/` mid-intro drops it, so it never replays when `/` is shown again. With reduced motion
   there is no intro (a media query, plus `useReducedMotion` for the script side). If JavaScript
   never runs, CSS still plays it and hides `Skip intro` at 3 s.
6. **Silent:** there is no audio on `/`. Browsers block an `AudioContext` until a user gesture,
   and an unexpected sound on a landing page is bad UX. The full replay keeps its sounds.

### Fallback: no excerpt

When `getOpeningLap` returns `null` (no finished race, the timeline is incomplete, OpenF1 failed,
or the build was too slow), `/` renders exactly what master renders today: `SeasonCalendar` with
the `<h1>{year} Season</h1>` heading and `LatestRaceHero` in its `hero` slot (or no hero before
any race has finished). There is no intro on that path.

### Card-to-race-page morph

1. On `/` and `/races/[year]`, a finished race's card (`RaceCard`) wraps its circuit in
   `<ViewTransition name={`circuit-${sessionKey}`} share={{ 'race-card': 'circuit-morph',
default: 'none' }} default="none">`. The race page hero (`RaceHero`) wraps its circuit the same
   way. The wrapper goes into `CircuitOutline` as an optional `transitionName` prop. Both sides
   render the SVG inside a box with the circuit's own aspect ratio (`aspectRatio: viewBox[2] /
viewBox[3]`, `max-h-full max-w-full`, centred). The two snapshots then have the same shape and
   the morph only moves and scales, without stretching.
2. The card's `Link` gets `transitionTypes={['race-card']}`. Only navigations that start from a
   card morph. Other navigations to and from these pages (the hero's `All {year} races` link, the
   header, Back) match `default: 'none'` and swap as today.
3. The race hero is behind a `<Suspense>` that awaits `params`, and with `partialPrefetching` a
   default `<Link>` loads only the App Shell. So the card upgrades its own prefetch when the
   visitor shows intent (pointer enter, focus, touch start):
   `prefetch={intent ? true : 'auto'}`. This is the hover-triggered pattern from
   `node_modules/next/dist/docs/app/guides/prefetching.md`. The per-link prefetch renders the hero
   from cached data, so the hero commits with the navigation and the pair forms. Without a
   finished prefetch (a quick tap, a slow connection), React forms no pair. The page swaps as
   today and the hero outline draws itself as today. Nothing breaks.
4. A morph arrival starts the destination outline already drawn: its 1.6 s self-draw doesn't
   replay inside the morph. Recommended: the `ViewTransition`'s `onShare` (fired on the mounted
   side when a pair forms) jumps the outline's progress to 1 and stops the draw animation. A
   direct load, or a navigation that didn't morph, still draws as today.
5. Unsupported browsers (no View Transitions, or no transition types) navigate normally.

## Motion

All springs come from `~/constants/motion`, and CSS easings from `motion.css`. Only `transform` and
`opacity` animate, apart from the existing `pathLength` outline draw and the view transition's own
group geometry.

**Intro (CSS, from first paint, gated by `[data-intro='play']`).** Times are from first paint:

| What                   | From → to                                                                            | When             | Curve                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------ | ---------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Gantry enters          | `translateY(-140%)`, opacity 0 → `translateY(0)`, 1                                  | 0-0.45 s         | `--ease-spring` (bounce 0, sampled), 0.6 s                                                                                        |
| Lamp column n (1-5) on | core scale 0.4 → 1, opacity 0 → 1; glow scale 0.6 → 1, 0 → 1                         | 0.4 + 0.3(n−1) s | core: new `--ease-lamp` (LIGHT_ON_SPRING bounce 0.35 / visualDuration 0.3 sampled into `linear()`, 0.45 s); glow: 0.35 s ease-out |
| Lights out             | every core and glow opacity → 0                                                      | 2.0 s            | 0.08 s ease-out (`LIGHTS_OUT_FADE`)                                                                                               |
| Headline launches      | `translateX(-24px)` → 0 (`-16px` below `sm`), opacity stays 1                        | 2.0-2.6 s        | `--ease-spring-bounce`, 0.9 s                                                                                                     |
| Team-colour streak     | a 3px bar under the headline: `scaleX(0)` → 1 (origin left), then stays as an accent | 2.0-2.4 s        | `--ease-spring`, 0.6 s                                                                                                            |
| Gantry leaves          | `translateY(0)` → `-140%`, opacity → 0                                               | 2.4-2.8 s        | 0.35 s `--ease-snap` (ease-out)                                                                                                   |
| Cars leave the grid    | preview clock starts at lights out, 5×                                               | 2.0 s            | the replay clock                                                                                                                  |

It is over by 2.8 s. When the intro doesn't play, the headline uses the normal `entrance-item`
rise and the streak is static. Interrupting it (Skip, Escape, leaving the route) sets
`data-intro="done"`, which jumps everything to the end state. Reduced motion: a
`prefers-reduced-motion: reduce` media query turns these utilities off.

**Preview.**

- Cars: `CarMarker` unchanged (translate from the clock motion value every frame, opacity tween
  by status).
- Tower rows: `motion.li` with `layout="position"` and `TOWER_REORDER_SPRING` (bounce 0.15,
  visualDuration 0.35), keyed by driver, with the green or red flash on the position from
  `usePositionFlash`. A car entering the top five comes in from `y: 12, opacity: 0` with the same
  spring. A car leaving fades out over 0.15 s ease-out (`AnimatePresence mode="popLayout"`,
  `initial={false}`). After a loop jump (`jumped`), rows move without animating, as `TimingTower`
  does after a long seek. The list is keyed by `useHiddenCount()`, so a reorder cut off by hiding
  the route can't leave rows offset (the fix in 5b73012).
- The places-gained chip changes number without animating.
- Loop: the stage wrapper's opacity goes 1 → 0 over 0.25 s ease-out. At 0 the clock seeks to the
  excerpt start (grid). Opacity then goes 0 → 1 over 0.3 s ease-out, with a 1 s hold on the grid
  before playback resumes. If the stage is hidden mid-fade, its opacity resets to 1 when it is
  shown again.
- Pause icon: the `PlayPauseButton` cross-fade and scale (`PLAY_ICON_SPRING`).
- Reduced motion: `MotionConfig reducedMotion="user"` drops the layout and transform animations.
  The flash, the loop fade and the icon swap use `INSTANT`.

**Morph (CSS on the view transition).** `::view-transition-group(.circuit-morph)` runs for
450 ms with `--ease-spring` (bounce 0). The image pair uses the default cross-fade (the card's
line, already tinted on hover, into the hero's team-colour line). The root snapshot doesn't
animate (`::view-transition-old(root)` and `-new(root)`: `animation: none`), so the rest of the
page swaps as it does today and only the circuit flies. `::view-transition { pointer-events: none
}`. Reduced motion: every `::view-transition-*` gets `animation-duration: 0s`.

## Data and rendering

**OpenF1:** no new endpoints and no new requests. The excerpt is cut from the replay timeline
that `getReplayTimeline` already builds and caches (`cacheLife('max')`). The build already builds
the latest race's timeline in `/api/replays/[sessionKey]`'s `generateStaticParams`, and the daily
cron (`/api/cron/replays`) prebuilds it too.

**Excerpt shape:** a valid `ReplayTimeline` (version 3), so the client decodes it with
`decodeTimeline` and plays it with `createReplayStore` and the existing components. It is built by
a pure `openingLapExcerpt(timeline)` in `src/lib/replay/excerpt.ts`:

- Window: `from = lightsOut − 3` s, `to = min(leader's lap 2 start + 2 s, lightsOut + 150 s)`
  (whole seconds). The 150 s cap bounds the payload when lap 1 runs long (a red flag, or no lap 2
  start).
- `t0` moves to `from`, and `duration = to − from`. `lightsOut`, `chequered` and every time are
  shifted by `from`. `chequered` stays after the end, so the tower never switches to the
  classification.
- `progress`: each car's series is sliced to `[from, to]` and delta-encoded again. A car that
  retires inside the window keeps its shorter series, so it goes `out`.
- `laps`: each car's lap 1 and lap 2 starts that fall inside the window.
- `positions`: the grid entries (time 0) plus the changes inside the window.
- `pits` and `trackStatus`: inside the window, clipped and shifted. A lap-1 Safety Car still
  tints the map.
- `gaps`: `{ step: 40, values: {}, intervals: {} }` (the preview shows no gaps), and `stints:
[]`.
- `track`, `drivers`, `totalLaps`, `positionQuality` and `classification` are unchanged.

**Measured size** (live Qatar 2026 timeline, session 11428, 88.8 s lap 1, 1,073 track points):

| Payload                             | Raw     | gzip    | brotli |
| ----------------------------------- | ------- | ------- | ------ |
| Full timeline (`/api/replays`)      | 488 KB  | 139 KB  | 123 KB |
| Opening-lap excerpt (95 s, 20 cars) | 27.2 KB | 10.7 KB | 8.0 KB |
| of which `track`                    | 15.7 KB | 6.5 KB  | 4.6 KB |
| of which `progress`                 | 6.4 KB  | 2.4 KB  | 2.0 KB |

The budget is ≤ 32 KB raw for the excerpt. `track` is the biggest part. If a long circuit goes
over budget, the fix is to send outline points every 10 m (`track` drops to about 9.6 KB). That
needs `TrackShape.step` widened from the literal `5`, so it is only done if needed.

**Server data function:** `getOpeningLap(sessionKey)` in `src/lib/data/openingLap.ts`, exported
from the `~/lib/data` barrel:

```ts
export const getOpeningLap = async (sessionKey: number): Promise<ReplayTimeline | null> => {
  'use cache';
  cacheTag(`replay-${sessionKey}`);
  // getReplayTimeline → ok: openingLapExcerpt(...) with cacheLife('max')
  //                     otherwise: null with cacheLife('hours')
};
```

The outer `cacheLife` is explicit, so it wins over the inner `minutes` lifetimes (see "Nested
caching behavior" in `cacheLife.md`). A missing or failed timeline is kept for an hour, not a
minute. Otherwise every regeneration of `/` would retry a 13-request build while OpenF1 is busy.
`/` already refreshes hourly through `getLatestRace`, so this adds no staleness.

**`/` (`src/app/page.tsx`):** stays `instant = true` and fully in the static shell, with no
`<Suspense>`. It awaits `getLatestRace` and `getSeasonYears` (in parallel, as now), then
`getOpeningLap(latest.sessionKey)`. All three are cached, so the page prerenders and keeps its
hourly refresh. It renders `<LiveRaceHero race excerpt />` plus `<SeasonCalendar year
headingLevel={2} />` when there is an excerpt, else today's tree.

- At build, the timeline is already in the build's cache from the API route's
  `generateStaticParams`, so the prerender of `/` should make no extra OpenF1 requests. Check this
  in the build log (AC12).
- At runtime, when a new race becomes the latest, the background regeneration of `/` may run the
  cold build. That happens off the request path: visitors keep getting the stale page. A failure
  gives the fallback hero for at most an hour.
- **LCP:** the headline is text painted at first paint, and it is never at opacity 0
  (Decision 8). The map is SVG (not an LCP candidate). The excerpt adds
  about 11 KB gzipped of inline flight data to the HTML.

**Client components:** `ReplayPreview` (owns the `ReplayStoreProvider` and the store made from
`decodeTimeline(excerpt)`), `PreviewTower`, `PreviewPauseButton`, `SkipIntroButton`, `IntroScope`, plus the
reused `TrackMap`, `CarMarker`, `TrackStatusTint`, `LapCounter` and `RaceClock`. `LiveRaceHero`,
`IntroLights` are Server Components. The preview store is created per mount
(never at module level). On the server it renders the grid frame, so the HTML shows the cars on
the grid before hydration.

**New hooks:**

- `usePreviewPlayback({ paused, intro })` in `src/hooks/usePreviewPlayback`: one place that
  decides play or pause from `!paused && inView && tabVisible && started && !looping &&
!reducedMotion`. It also sets speed 5 on mount, runs the loop (it watches the clock and acts at
  `duration − 1`, so `useReplayClock` never reaches `finish()`), seeks to the still frame under
  reduced motion, and resets the stage opacity on show. `useReplayClock` is mounted unchanged
  beside it. `useStartSounds`, `useReplayShortcuts` and `useResetReplayOnHide` are not mounted in
  the preview.
- `useIntroPhase()` in `src/hooks/useIntroPhase`: reads the intro store, resolves when lights out
  has passed (by the CSS animation's `finished`), and handles `Escape` and the skip while
  playing.
- `useIntroTracker()` and `useTopLanding()`: drop the intro away from `/`, and land a card click
  at the top of the race page.

**Race page (`src/app/races/[year]/[slug]/(result)/layout.tsx` and `(result)/page.tsx`):**
`RacePodium`, `Tabs` and `RaceClassification` each `await navigation()` (from `next/cache`) before
their data, inside the `<Suspense>` boundaries they already have. A per-link prefetch from a card
then renders only `Hero` (`raceFrom` → `getRace`, served from the cached season), so a hover never
calls OpenF1 for a race result. The rest renders on navigation as it does today with the App
Shell. Static prerenders (the latest race at build, ISR pages after a first visit) still include
everything (`navigation.md`: "Static prerenders still include the content"), and the race page's
`generateStaticParams` is unchanged.

**Route handlers, metadata, OG images:** unchanged.

## Stages

1. **Opening-lap excerpt** (server). In `src/lib/replay/excerpt.ts`, `openingLapExcerpt(timeline)`
   (pure; export it from the `~/lib/replay` barrel). In `src/lib/data/openingLap.ts`,
   `getOpeningLap(sessionKey)` as above; export it from `~/lib/data`. Unit tests in
   `excerpt.test.ts`: the window, shifted times, re-encoded progress that decodes to the original
   slice, the grid kept, a lap-1 retirement, a missing lap 2 start (cap), Safety Car clipping,
   `decodeTimeline` + `towerAt` on the excerpt giving the same top five as the full timeline at
   the same moment, and the size of a 20-car, 100 s, 1,100-point fixture ≤ 32 KB. Mocked tests for
   `getOpeningLap` returning `null` for each non-ok reason.
2. **Hero-only race prefetch** (server). Add `await navigation()` to `RacePodium` and `Tabs` in
   `(result)/layout.tsx` and to `RaceClassification` in `(result)/page.tsx`. Check
   `npm run build`: the latest race page is still fully prerendered. Check `next start`: a
   `prefetch={true}` link to an unvisited race makes no OpenF1 request (server log), and a
   navigation still shows the podium, tabs and classification.
3. **Replay preview** (app). Add `ReplayPreview`, `PreviewTower` and `PreviewPauseButton` (with
   `constants.ts` for class strings, the speed, the still-frame offset and the loop timings) in
   `src/components/replay`, with `ReplayPreview` exported from the barrel. Add an optional
   `className` on `TrackMap`. Add `usePreviewPlayback`. Tests: autoplay decisions (in view, hidden
   tab, paused by the visitor, reduced motion), a loop with no `ended` state, the still frame
   under reduced motion, and the button labels and keyboard.
4. **Live hero on `/`** (app). Add `src/components/home/LiveRaceHero` (+ `index.ts`, the group
   barrel `src/components/home/index.ts`, `constants.ts`). Add a `headingLevel` prop on
   `SeasonCalendar` (default 1). Wire `src/app/page.tsx` for both paths. Test that the fallback
   renders today's tree and the hero path renders `h1` "Rewatch every Grand Prix" with
   `h2 "{year} Season"`. Layout at 375 / 768 / 1024 / 1440.
5. **Lights-out intro** (app). Add `IntroScope` and `SkipIntroButton` in `src/components/home`,
   `IntroLights` in `src/components/replay`, `IntroTracker` in `src/components/layout`, the intro
   store and `useIntroPhase`. Add the keyframes, utilities and `--ease-lamp` to
   `src/styles/motion.css`. Sync the preview start to lights out.
6. **Card-to-race morph** (app). Add the `transitionName` prop on `CircuitOutline` (the
   `ViewTransition` wrapper, the aspect-ratio box and the `onShare` drawn-on-arrival behaviour).
   Use it in `RaceCard` and `RaceHero`. Add the intent prefetch upgrade and
   `transitionTypes={['race-card']}` on `RaceCard`'s link, and the view-transition CSS (with
   reduced motion) in `motion.css`. Tests: the card link's prefetch goes `'auto'` → `true` on
   pointer enter and focus, the names are unique per page, and the outline is drawn at once after
   `onShare`.

## Acceptance criteria

- **AC1** With an excerpt, `/` shows the live hero at the top, above the season calendar. The
  hero has `<h1>Rewatch every Grand Prix</h1>`, the eyebrow `Latest race · {race name}`, the
  winner and a `Watch full replay` link to `/races/{year}/{slug}/replay`. Below it come
  `<h2>{year} Season</h2>`, the season tabs and the cards. The old `LatestRaceHero` card does not
  appear.
- **AC2** The map shows one dot per car with data, in team colours, with a ring for each team's
  second car, starting on the grid. The dots move round the circuit through lap 1. The tower
  lists five rows whose order matches the full replay's tower at the same race time (compare
  `/races/{year}/{slug}/replay` scrubbed to the same "0:xx"). Rows slide to new places on an
  overtake, with a green or red flash. A car entering or leaving the top five slides or fades
  instead of popping. In 2026 Qatar the top five stays Russell, Antonelli, Norris, Piastri,
  Hadjar from lights out until Norris drops to seventh at 10 s, with no rows overlapping and no
  false gain or loss chips (Decision 24).
- **AC3** The status row shows `Lap 1 / {total}` and the race clock (`Lights out in 0:0x`, then
  `0:xx`). They advance at 5× wall-clock speed (for a ~90 s opening lap, one loop takes 18-25 s).
- **AC4** When the excerpt ends, the stage fades out, returns to the grid, fades in, holds about
  1 s and plays again, indefinitely. It never stops by itself and never shows "Replay from start".
  The tower rows don't animate across the jump.
- **AC5** The pause button toggles between `aria-label` `Pause preview` and `Play preview`. It
  stops and resumes the cars and the clock, works with Enter and Space, and has a visible focus
  ring. A pause by the visitor holds through scrolling away and back, switching tabs, a loop
  point, and navigating away and back.
- **AC6** Scrolling the hero out of view (below 20% visible) pauses playback: the race clock
  reads the same when it comes back (±1 s). Scrolling back resumes it, unless the visitor paused.
- **AC7** Hiding the tab pauses playback, and showing it again resumes it, unless the visitor
  paused.
- **AC8** Go from `/` to a race page by a link, then back to `/` by the header link. The preview
  resumes from where it was, no tower row sits offset from its slot, the stage is fully opaque,
  and the intro does not replay.
- **AC9** With reduced motion, `/` shows no intro and no autoplay. The map shows the cars 20 s
  after lights out, the tower matches that moment, and the button reads `Play preview`. Pressing
  it plays the loop.
- **AC10** Loading `/` makes no request to `/api/replays/*`. The excerpt test fixture is ≤ 32 KB
  of JSON, and the PR notes the measured excerpt size for the live latest race. Compared with
  master, the gzipped HTML of `/` grows by ≤ 17 KB (Decision 18).
- **AC11** When `getOpeningLap` returns `null`, `/` is identical to master: `<h1>{year} Season`,
  tabs, the `LatestRaceHero` card, then the cards. There is no intro and no preview. A test
  covers it.
- **AC12** `npm run build` passes. `/` is prerendered with the same hourly revalidation as on
  master, and the build log shows no more OpenF1 requests than master's build.
- **AC13** Load `/` with motion allowed. The gantry slides in over the
  map, the five light columns come on one by one about 0.3 s apart, and all go out together at
  about 2.0 s. The cars leave the grid within 100 ms of lights out, the headline launches at
  lights out, and the gantry is gone by 2.8 s.
- **AC14** A reload of `/` plays the intro again. Arriving at `/` by an in-app link shows no
  intro: the hero uses the normal entrance and the cars start once the page is interactive.
- **AC15** During the intro, `Watch full replay`, the header links and the cards are clickable,
  the page scrolls, and the intro causes no layout shift (CLS 0 from it in the Performance panel).
- **AC16** During the intro, `Skip intro` is focusable before `Watch full replay`. Activating it,
  or pressing Escape, ends the intro at once: the gantry is gone, the headline is in place and the
  cars start. Focus moves from `Skip intro` to the pause button. The button is not present after
  the intro.
- **AC17** No `AudioContext` is created on `/`, and no sound plays.
- **AC18** The headline is visible from the first paint, so LCP is not delayed by the intro.
  Lighthouse mobile LCP on `/` (with the intro) is within 200 ms of master.
- **AC19** At 375px: no sideways scroll, the headline wraps, `Watch full replay` is on the first
  screen at 375×667, the map is full width, tower names show the surname or the code (never an
  ellipsis), and the pause and skip buttons are at least 44×44.
- **AC20** In desktop Chromium, hover a finished race card on `/` or `/races/2025` for about
  1 s, then click it. The circuit moves and scales from the card into the race hero's circuit
  over about 450 ms without stretching. The destination outline is fully drawn (no redraw), and
  the rest of the page swaps as it does on master.
- **AC21** Clicking a card straight away with no prefetch, using Firefox or any browser without
  view transitions, using Back, or using the race hero's `All {year} races` link navigates as on
  master: no morph, the hero outline draws as today, and no console errors (including duplicate
  `view-transition-name`).
- **AC22** With reduced motion, a card click swaps to the race page with no morph.
- **AC23** Hovering a card triggers one per-link prefetch whose server render asks for no race
  result: it stops below `navigation()` (a unit test covers this). The first request of any kind
  for a race page not generated yet still makes Next prerender the whole page in the background,
  fetching that race's result once, as master does (accepted by the user, 2026-12-04). After the
  navigation, the race page still shows its podium, tabs and classification, and the latest
  race's page is still fully prerendered at build.
- **AC24** `npm run typecheck`, `npm run lint`, `npm run format:check`, `npx vitest run`
  (PowerShell) and `npm run build` all pass.
- **AC25** For a race whose tracking data is approximate, the preview plays and shows
  "Approximate positions: this race's tracking data is limited." under the map, as the replay
  does. It wraps at 375px and doesn't cover the pause button.
- **AC26** A tower row for a car that has gained places since the grid shows `+n` in the gain
  colour, and one that has lost places shows `−n` in the loss colour. A car level with its grid
  slot shows no chip. A screen reader hears it as "up n places from the grid" or "down n places
  from the grid".
- **AC27** Replay timelines drop OpenF1 positions that sit 3 or more places from the car's location
  and correct themselves within 3 s (Decision 24), in the full replay and the hero alike. Genuine
  one-place swaps, lasting moves (spins, stops, retirements) and approximate races are unchanged,
  and every moment still has one car per place.

## QA notes

- Lap-1 incidents: a retirement on lap 1 (the car fades out of the map and drops out of the top
  five), a Safety Car or red flag on lap 1 (the track tints, and the excerpt is capped at 150 s),
  and a pit-lane starter (dimmed while in the lane).
- A race with `positionQuality: 'approximate'` (the preview plays, with the replay's note under the map; Decision 13).
- Loop edges: pause exactly at the loop fade, hide the tab mid-fade, and navigate away mid-fade.
  On return the stage is opaque and either resumes or holds paused.
- Hydration slower than 2 s (DevTools CPU 6× and Slow 4G): the cars still start at or right after
  lights out, never before, and the gantry doesn't stick.
- Leave `/` by a link mid-intro, then come back: no replay of the intro, and no stuck gantry.
- Reload `/` several times: the intro plays each time, with no stuck gantry.
- Reduced motion switched on while the preview is playing: it keeps the visitor's choice (it
  doesn't jump), and new pages behave as AC9.
- Morph: from `/` and from `/races/2025`; the latest race's card on `/` (the hero above also
  shows that race); with the card mid-hover-lift; at 375px with a tap (expect no morph unless the
  prefetch finished); in Safari 18 (it may differ, and must not break); Back from the race page.
- Keyboard only: Tab to a card and Enter (focus triggers the prefetch upgrade), Tab through the
  hero (Skip, Watch full replay, Pause), and Escape during the intro.
- Screen reader: the hero's headings, the "Preview of the opening lap…" line, the tower's list
  name, and a silent map (no live region spam).
- Long names at 375px in the tower (Hülkenberg, Antonelli), and a long race name in the eyebrow
  ("São Paulo Grand Prix").
- Before any race of the current season has finished (the previous season's latest race is used),
  and with no finished race at all (fallback without a hero).

## Screenshots

`docs/specs/live-landing-hero/screenshots/`. Each shot gets a fresh browser context, so motion
shots play the intro.

| Shot                     | Route         | Viewport | Motion | Steps                                                               |
| ------------------------ | ------------- | -------- | ------ | ------------------------------------------------------------------- |
| home-still-desktop       | `/`           | desktop  | off    | wait for `role=button[name='Play preview']`, fullPage               |
| home-still-mobile        | `/`           | mobile   | off    | wait for `role=button[name='Play preview']`, fullPage               |
| intro-lights-desktop     | `/`           | desktop  | on     | wait 1400 ms (three columns lit)                                    |
| intro-lights-mobile      | `/`           | mobile   | on     | wait 1400 ms                                                        |
| preview-racing-desktop   | `/`           | desktop  | on     | wait 9000 ms (mid-lap, tower reordered)                             |
| preview-racing-mobile    | `/`           | mobile   | on     | wait 9000 ms, fullPage                                              |
| preview-paused-desktop   | `/`           | desktop  | on     | wait 6000 ms, click `role=button[name='Pause preview']`             |
| card-hover-desktop       | `/races/2025` | desktop  | on     | hover the first finished card, wait 600 ms                          |
| race-after-morph-desktop | `/races/2025` | desktop  | on     | hover the first finished card, wait 1000 ms, click it, wait 1200 ms |

## Open questions

None: the user answered all seven on 2026-12-04 (Decisions 8-14).

## Decisions

Made by the user before this spec (2026-12-04):

1. `/` gets a new hero playing the latest finished race's opening lap on a large circuit:
   team-coloured car dots, a top-5 tower that reorders with springs, a lap clock, looping, with
   "Watch full replay". The headline is along the lines of "Rewatch every Grand Prix".
2. A lights-out intro: five start lights fill and go out, the headline launches in and the cars
   leave the grid. Played once per browser session, under 3 seconds, skippable, never blocking.
3. A fluid card-to-race-page circuit morph (the circuit outline on a calendar card turns into the
   race page's hero circuit). This is a partial take on idea E.
4. It lives on `/` as a new hero with the season calendar below it, not as a separate landing
   page.
5. Spoilers are fine: the latest race is used, and the page already names the winner.
6. The server sends only a small, short excerpt of the race, never the whole timeline, and the
   payload is measured (see Data and rendering: 27 KB raw / 11 KB gzip for Qatar 2026). Reduced
   motion shows a still frame. If replay data is missing, `/` falls back to today's
   `LatestRaceHero`.
7. Out of scope: a scroll-driven showcase, a championship battle chart, and other polish ideas
   (card tilt, number counters, ticker).

Answers to the planning questions, from the user (2026-12-04):

8. Headline launch: painted at first paint at full opacity, held 24px back on the grid, and springs
   into place at lights out with a team-colour streak drawing under it. LCP is unaffected.
9. Preview speed: 5× (a ~90 s opening lap loops in about 18 s).
10. Copy: eyebrow `Latest race · {race name}`, headline `Rewatch every Grand Prix`, sub copy
    `Every car on track and the running order, lap by lap. Here's the start of the {race name}.`,
    link `Watch full replay`, pause button `Pause preview` / `Play preview`, skip `Skip intro`.
11. The intro plays only when `/` is the page loaded first (a full load, once per tab session),
    not when arriving at `/` by an in-app link.
12. Cards prefetch the race hero for the morph on intent (pointer enter, focus, touch start), not
    as they scroll into view. On phones the morph will rarely play, which is accepted.
13. A race whose tracking data is approximate still plays the preview, with the replay's existing
    note under the map.
14. The top-5 tower shows places gained or lost since the grid (`+3`, `−2`).

Answers during the build, from the user (2026-12-04):

15. On `/`, the `{year} Season` heading is smaller (about `text-4xl sm:text-5xl`) so the hero's
    headline leads, and race card titles sit one heading level below it, with no visual change.
    Season pages keep their size.
16. The live hero's `Watch full replay` link prefetches only on hover, focus or touch, so `/`
    downloads no timeline on load.
17. The race clock is reused unchanged, so it reads `0:00:41` where this spec writes `0:41`.
18. AC10's HTML budget is 17 KB, raised from 15 KB: the built page grows by 16.7 KB gzipped, mostly
    the excerpt, and LCP stays within AC18.
19. The race clock is hidden while the intro runs, since `Skip intro` takes its place.
20. A card click lands at the top of the race page, so the hero is on screen and the morph can play
    (master scrolls to the tab panel). Tab switches and Back keep their scroll positions.
21. AC20 is about race pages the server has already generated: the first-ever visit to a race may
    swap without a morph.
22. The lights-out intro plays on every full load or refresh of `/`, replacing "once per browser
    session" in Decisions 2 and 11. In-app arrivals still show no intro.

Settled while planning (not user calls):

- The intro is silent: browsers block audio before a gesture, so it couldn't start with the
  lights anyway. The replay keeps its sounds.
- The link label is "Watch full replay", as the user worded it, to set it apart from the preview.
  The replay page and race page keep "Watch replay".

23. No injected script for the intro (no `dangerouslySetInnerHTML`): it is rendered playing by the
    server and gated by CSS. As a result it also plays when JavaScript is blocked, and `Escape`
    pressed before hydration is ignored.
24. False position bursts from OpenF1 are dropped where the timeline is built, so the hero and the
    full replay agree (2026 Qatar, 7.4-10 s after lights out: Russell P1 > P13 > P1, Norris
    P3 > P22 > P7, Hadjar P1, while the car locations keep Russell first). The user's rule: a
    reported position is dropped only when it is **3 or more places** from where the car's location
    puts it **and** the car is back in agreement **within 3 s**; the cars it displaced are held
    with it, so places stay unique. Nothing is dropped for an approximate race, before lights out,
    after the flag, during or for 20 s after a red flag, within 5 s of a car's time in the pit lane,
    for a retired car, for a car with stale location, or for a car whose location and position
    disagree for longer than 3 s. Tuned on 12 races from 2025-26: 2 places would also catch genuine
    one-place swaps, and 4 misses 6 of Qatar's 16 false runs. Known miss: 2025 Bahrain, about
    lap 40, Russell P3 > P10 > P2 over 3.6 s (longer than 3 s, so it stays).
