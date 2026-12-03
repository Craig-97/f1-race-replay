# Race Replay MVP

Status: Built
Branch: `feature/race-replay-mvp` (PR 1), `feature/race-replay-player` (PR 2)

## Why

A visitor lands on an animated season calendar, opens any Grand Prix since 2023, and watches the
race play back as a live broadcast: every car moving round a track map drawn from real position
data, and a timing tower that reshuffles as overtakes happen, with play/pause, speed and a
scrubber. It is also a portfolio piece, so every route uses a clear Next.js rendering mode
(static shell, `'use cache'` + `cacheLife`, `generateStaticParams` + ISR App Shells, `<Suspense>`
streaming, a cached route handler) that the README can explain.

## Scope

In:

- Season calendar on `/` (latest season) and `/races/[year]` (2023 to the current season), with
  a season switcher, round cards, winner, and an animated circuit outline per card.
- "Latest race" hero on `/` and a stable alias `/races/latest/replay` (307 to the most recent
  finished race's replay) for the README and sharing.
- Every finished race since 2023 is replayable: the latest one is prerendered at build, the rest
  are built on first visit and instant afterwards.
- Race page `/races/[year]/[slug]`: race header, circuit outline, podium, full classification,
  and a **Watch replay** link.
- Replay page `/races/[year]/[slug]/replay`: track map with team-coloured cars, broadcast timing
  tower (position, driver, interval or gap, tyre, PIT / OUT), lap counter, track status
  (Safety Car, VSC, red flag, chequered flag), play/pause, speed, scrubber with lap ticks and
  flag bands, keyboard shortcuts.
- Server-side replay builder: fetches OpenF1 per driver, projects samples onto the track,
  downsamples to a compact timeline, served by a cached route handler.
- Visual foundation: fonts, colour tokens, `MotionConfig`, site header and footer (with the
  unofficial-project disclaimer), focus styles.
- README section explaining each rendering choice.

Out (not this time, design stays open to them):

- Head-to-head driver comparison (`/compare?a=..&b=..`, rendered per request from `searchParams`).
  The replay route handler is reusable for it.
- Driver card modal via an intercepting route from the timing tower. Tower rows are buttons that
  only highlight a car for now, so they can later become `<Link>`s to `@modal/(.)driver/[number]`.
- Dynamic OG images per race (`opengraph-image.tsx` under the race segment). Static metadata
  titles and descriptions are in.
- Championship bump chart.
- Sprint races, qualifying and practice sessions; car telemetry (speed, throttle, gear from
  `car_data`); team radio; weather; pit-lane geometry on the map; driver headshots (they are
  formula1.com images).

## How it works

### Site chrome (all routes)

- Header: wordmark "Race Replay" (text, no F1 marks) linking to `/`, and the season switcher on
  calendar pages. Footer: "Unofficial fan project. Not associated with Formula 1. Data from
  OpenF1." with a link to openf1.org.
- Dark only (already `color-scheme: dark`). Visual direction **Night broadcast**: near-black
  `#0a0a0b` with a faint carbon grid (a repeating CSS gradient at ~4% opacity), glassy panels
  (`bg-white/4`, `backdrop-blur`, 1px `white/8` borders), team colours as the only strong
  colour, one signal-red accent (`#ff3b30`-ish, defined once as a token) for live / playing
  state. Type: **Barlow Semi Condensed** (600–700, italic for driver codes and positions) for
  headings and the tower, **Geist** for body, **Geist Mono** with `tabular-nums` for every time,
  gap and lap figure. All three via `next/font/google`.

### Statuses (used everywhere)

A race session is one of:

- **cancelled**: `is_cancelled` is true. Not linked, no slug.
- **upcoming**: `date_start` is in the future. Not linked.
- **pending**: started, but not yet finished by the rule below (in progress, or just ended and
  OpenF1 hasn't got full data). Card shows "Results soon", not linked.
- **finished**: `date_end` is at least **3 hours** in the past **and** `session_result` has a
  P1 row for it. Only finished races are linked, replayable, and can be "the latest race".

The latest race is the finished race with the greatest `date_end` across the current season (or
the previous season if the current one has none finished yet).

### Season calendar: `/` and `/races/[year]`

- `/` renders the calendar of the latest season that has at least one finished race (today:
  2026). `/races/[year]` renders any season from 2023 to the current one; other years 404.
- `/` only: above the calendar, the **Latest race** hero: eyebrow "Latest race", the Grand
  Prix name and date ("Qatar Grand Prix · 29 Nov 2026" today), winner code with team-colour
  bar, the circuit outline large, and the primary button **Watch replay** linking to that
  race's replay URL (`/races/2026/qatar/replay`). Below `md` the outline is a small (56px) mark
  in the top-right corner beside the eyebrow, so nothing sits under the text and the button
  stays on the first screen at 375×667.
- Top of the page: page title "2026 Season" (h1), a one-line intro ("Pick a Grand Prix and
  rewatch it as live timing."), and the **season switcher**: a horizontal tab list of years
  (2023, 2024, 2025, 2026) as links to `/races/[year]`, with the current year marked
  `aria-current="page"`. At 375px it scrolls sideways inside its own row; the page never does.
- Below, a grid of **race cards** in calendar order: 1 column at 375px, 2 at `sm`, 3 at `lg`,
  4 at `xl`. Each card shows:
  - "Round 12" and the date ("6 Jul", in the race's local date from `gmt_offset`).
  - Grand Prix name ("British Grand Prix"), circuit and country ("Silverstone, United Kingdom").
  - The circuit outline (SVG), stroked in neutral, start/finish marked by a short tick.
  - Finished races: the winner's three-letter code with a team-colour bar ("Winner NOR").
    The whole card is a link to the race page.
  - Upcoming races: "Upcoming" badge, no winner, not a link.
  - Pending races: "Results soon" badge, no winner, not a link.
  - Cancelled races: "Cancelled" badge, dimmed, not a link.
  - Long names wrap (e.g. "Barcelona Grand Prix" at 375px); nothing is truncated.
- Cards use `<Link>` with default prefetch (App Shell only). Prefetching full race pages for 24
  cards would cost a server render per card.

### Race page: `/races/[year]/[slug]`

- Back link "All 2025 races" to `/races/2025`.
- Hero: "Round 24 · 7 Dec 2025", h1 "Abu Dhabi Grand Prix", "Yas Marina Circuit, United Arab
  Emirates". Beside it on desktop (below it on mobile), the circuit outline at large size.
- Primary button **Watch replay** → `/races/2025/abu-dhabi/replay`. Race pages exist only for
  finished races; a direct URL to an upcoming or pending race's slug shows the race header with
  "Replay available a few hours after the race." and no podium or table.
- **Podium**: three cards in P2, P1, P3 order on desktop (P1 raised), stacked P1, P2, P3 on
  mobile. Each: position, full name, team, team-colour bar, race time (P1) or gap ("+12.594s").
- **Classification**: table with Pos, Driver (code + full name, team-colour bar), Team, Laps,
  Time/Gap, Points. DNF / DNS / DSQ rows show that label in the Time/Gap column. At 375px the
  table drops the Team and Laps columns, the header reads "Pts", and Driver shows code +
  surname (OpenF1 `last_name`) on one line; the full name stays available to screen readers.
- **Error states**: if the results can't be loaded (OpenF1 busy), the race header stays and the
  podium and table are replaced by a panel, "Couldn't load the results. OpenF1 may be busy.",
  with **Try again**. Any other page error shows the not-found page's layout with a "Red flag"
  heading, **Try again** and **Go to the calendar** (`error.tsx` at the root and on the race
  page; Next 16's `retry`, which re-fetches, not `reset`).
- Unknown slug for the year → `not-found` page with a link back to the season.

### Replay: `/races/[year]/[slug]/replay`

Desktop (1440 × 900), one screen, no page scroll:

- Top bar: back link "Abu Dhabi Grand Prix" (to the race page), race title, **lap counter**
  "Lap 23 / 58", race clock "0:41:07" (elapsed since lights out; negative times show as
  "Lights out in 0:08"), and the **track status chip** ("Green", "Safety Car", "Virtual Safety
  Car", "Red flag", "Chequered flag") coloured green, yellow, yellow, red, white.
- Left (flexible width): **track map**. SVG circuit outline (thick dark stroke with a lighter
  centre line), start/finish tick, and one dot per car in team colour. Teammates share a
  colour, so the team's second driver (higher car number) gets a ring with a dark centre, the
  first a solid dot; the tower uses the same marker. A car in the pit lane is drawn at 40%
  opacity on the nearest point of the track (no pit-lane geometry in the MVP). Retired cars fade
  out. The leader's dot has a thin white halo. Hovering or focusing a tower row enlarges that
  car and shows its code label on the map.
- Right (340px): **timing tower**, an ordered list of all cars:
  - Position number, marker in team colour, three-letter code, interval or gap, tyre compound
    letter in a compound-coloured ring (S red, M yellow, H white, I green, W blue), status tag.
  - Header with a two-option segmented control: **Interval** (default, gap to the car ahead)
    and **Leader** (gap to the leader). Leader row shows "Leader" in Interval mode and lap
    "Lap 23" in Leader mode. Lapped cars show "+1 Lap". Cars in the pit lane show "PIT",
    retired cars drop to the bottom with "OUT", disqualified at the end show "DSQ".
  - Rows reorder with layout animation when positions change.
  - Each row is a `<button>` (hover/focus highlights the car; click pins the highlight, click
    again or Escape unpins). It is the hook for the later driver-card modal.
- Bottom bar under the map: **Play / Pause** button (label swaps, Space toggles), **speed** as
  a radio group "1×, 2×, 5×, 10×, 30×, 60×" (default **10×**), and the **scrubber**:
  a full-width native `<input type="range">` styled as a timeline with one tick per lap of the
  leader, coloured bands for Safety Car / VSC (yellow) and red flag (red) periods, and
  `aria-valuetext` "Lap 23 of 58, 0:41:07". Dragging seeks; playback continues from there if it
  was playing.
- Keyboard: Space play/pause (unless focus is in a form control that uses Space itself),
  ← / → seek 10 s, Shift + ← / → previous / next lap, `,` / `.` slower / faster. Shortcuts are
  listed in a "Keyboard shortcuts" disclosure under the controls.
- The page opens **paused** (never autoplays) with a large Play button centred over the map
  (it duplicates the bar's Play button and disappears once playback starts).
- Playback starts 10 s before lights out with cars on the grid and the tower in grid order, and
  ends 10 s after the last running car takes the chequered flag. At the end the tower shows the
  official classification, the chip reads "Chequered flag", playback stops and the Play button
  reads "Replay from start".

Mobile (375 × 667), scrolling page:

- Compact top bar (back link, "Lap 23 / 58", status chip; the race clock moves under the map).
- Map full width (aspect ratio of the outline, max 60vh).
- Controls directly under the map: Play/Pause and speed on one row, scrubber full width on the
  next. The control block is `sticky` to the top once the map scrolls away, so the tower can be
  read while controlling playback.
- Tower below as a full-width list with the same columns; segmented control above it.

Loading:

- The page shell (top bar frame, map frame, controls disabled, tower skeleton of 20 rows) is
  static. The race title streams in.
- While the timeline loads, the map shows the circuit outline drawing itself in a loop as the
  loader, with text "Loading replay…". After 4 s with no data: "Building this replay for the
  first time. This takes up to a minute, then it's instant for everyone." On failure: "Couldn't
  load this replay." with a **Try again** button.

## Motion

Values are starting points for frontend-developer; keep the character. Everything goes through
`<MotionConfig reducedMotion="user">` at the root; anything outside Motion checks
`useReducedMotion`.

- **Page entrances** (calendar heading, race hero, replay top bar): opacity 0 → 1 and y 12 → 0,
  spring `{ type: 'spring', bounce: 0, visualDuration: 0.45 }`, children staggered 0.06 s.
  Reduced motion: opacity only, 0.2 s ease-out tween.
- **Race cards** enter when they scroll into view (`whileInView`, `once`, `amount: 0.3`):
  opacity 0 → 1, y 24 → 0, spring `bounce: 0.15, visualDuration: 0.5`, stagger 0.04 s by
  index within the row. The outline then draws: `pathLength` 0 → 1, tween 1.1 s
  `[0.22, 1, 0.36, 1]`. Hover / focus-visible: card y 0 → -4 and scale 1 → 1.02 (spring
  `bounce: 0.3, visualDuration: 0.3`), outline stroke cross-fades to the winner's team colour,
  and a small dot laps the outline once (Motion `offsetDistance` on CSS `offset-path`, 1.6 s
  linear). Interrupted hover springs back from where it is. Reduced motion: no y, scale, draw or
  lap dot; outline shows fully drawn; colour change is an instant swap.
  - `pathLength` is a stroke-dash animation. The user allowed it as an exception to "transform
    and opacity only", for small SVG outlines only (cards, race hero, replay loader), never the
    replay map or anything full-screen. Stage 7 records this in CLAUDE.md. The lap dot uses
    `offset-distance`, which is composited.
- **Season switcher**: the active-tab underline is a shared `layoutId` element that slides to
  the new tab, spring `bounce: 0.2, visualDuration: 0.35`. Reduced motion: instant.
- **Race page**: hero outline draws (`pathLength` 0 → 1, 1.6 s tween as above), start/finish
  tick fades in at the end. Podium cards rise y 40 → 0 with opacity, spring `bounce: 0.25,
visualDuration: 0.6`, order P1 (0 s), P2 (0.1 s), P3 (0.2 s). Classification rows fade in
  (opacity only, 0.25 s, stagger 0.015 s, capped at 0.3 s total). Reduced motion: static.
- **Replay cars**: not a Motion animation but playback. One `requestAnimationFrame` clock
  (`useReplayClock`) drives a `MotionValue<number>` of replay time; each car's `x` / `y` are
  `useTransform`s of it, written to `transform` on an SVG `<g>`, with no React re-render per
  frame. Positions interpolate along the track (see Data). Highlighted car: scale 1 → 1.6,
  spring `bounce: 0.3, visualDuration: 0.25`; label fades in 0.15 s. Pit / retired opacity
  changes: 0.3 s ease-out tween. Reduced motion: playback still works (it is the content), but
  never autoplays; highlight scale and fades are instant.
- **Timing tower reorder**: each row is a `motion.li` with `layout="position"`, spring
  `bounce: 0.15, visualDuration: 0.35`. A driver who gains places gets a brief green flash on
  the position number, one who loses gets red (opacity 0 → 0.6 → 0 of an overlay, 0.6 s).
  When scrubbing or at 30× and 60×, a reorder that lands within 150 ms of the previous one
  re-targets the running spring rather than queueing. On a seek of more than 30 s the tower
  jumps without layout animation (`layout` disabled for that commit). Reduced motion: rows
  jump, no flash.
- **Track status chip**: label change cross-fades (opacity, 0.2 s) and the chip's background
  colour changes with it. Reduced motion: instant.
- **Play / Pause icon**: icons cross-fade and scale 0.8 → 1, spring `bounce: 0,
visualDuration: 0.2`.
- **Replay loader**: outline draws `pathLength` 0 → 1 → (fade) loop, 1.8 s, until data
  arrives; then the loader fades out (0.25 s) and the real map fades in. Reduced motion: static
  outline with the text only.

## Data and rendering

### OpenF1 (verified 2 Dec 2026 with filtered requests)

Base `https://api.openf1.org/v1`. Every call goes through `src/lib/openf1` (server-only, Zod at
the edge). Field names below are the ones OpenF1 returns.

| Endpoint         | Filter                                                               | Size seen                                       | Fields we use                                                                                                                                                                                                                                |
| ---------------- | -------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sessions`       | `year=2025&session_name=Race`                                        | 8.6 KB, 24 rows                                 | `session_key`, `meeting_key`, `circuit_key`, `circuit_short_name`, `country_name`, `country_code`, `location`, `date_start`, `date_end`, `gmt_offset`, `is_cancelled`                                                                        |
| `meetings`       | `year=2025`                                                          | 25 rows (includes Pre-Season Testing)           | `meeting_key`, `meeting_name`, `location`, `country_name`, `circuit_short_name`                                                                                                                                                              |
| `session_result` | `position<=3&session_key=<k1>&session_key=<k2>…` (repeated key = OR) | ~3 KB per race                                  | `position`, `driver_number`, `number_of_laps`, `points`, `dnf`, `dns`, `dsq`, `duration`, `gap_to_leader` (number, `"+1 LAP"` string, or null)                                                                                               |
| `drivers`        | `session_key=<k>` (or repeated keys for a season's races)            | 8 KB per race, 20 rows (22 in 2026)             | `driver_number`, `name_acronym`, `full_name`, `broadcast_name`, `team_name`, `team_colour` (hex without `#`, changes between sessions, may be null)                                                                                          |
| `laps`           | `session_key=<k>`                                                    | 550 KB, ~1,150 rows                             | `driver_number`, `lap_number`, `date_start` (lap 1 = lights out, may be null in some races), `lap_duration` (may be null), `is_pit_out_lap`                                                                                                  |
| `location`       | `session_key=<k>&driver_number=<n>` (+ `date>`/`date<` for a window) | ~4.3 MB per driver per race                     | `date`, `x`, `y`, `z` (decimetres; ~3.7 Hz with noisy timestamps: 0.06–0.46 s gaps)                                                                                                                                                          |
| `position`       | `session_key=<k>`                                                    | 77 KB, ~670 rows                                | `date`, `driver_number`, `position` (events on change; 20 rows before the start give grid order)                                                                                                                                             |
| `intervals`      | `session_key=<k>`                                                    | ~190 KB per driver, ~3.4 s cadence, ~4 MB total | `date`, `driver_number`, `gap_to_leader`, `interval` (number, `"+1 LAP"` string, or null)                                                                                                                                                    |
| `stints`         | `session_key=<k>`                                                    | 7 KB                                            | `driver_number`, `lap_start`, `lap_end`, `compound`                                                                                                                                                                                          |
| `pit`            | `session_key=<k>`                                                    | 5 KB                                            | `date`, `driver_number`, `lap_number`, `lane_duration` (`pit_duration`, `stop_duration` may be null)                                                                                                                                         |
| `race_control`   | `session_key=<k>`                                                    | 30 KB                                           | `date`, `category` (`Flag`, `SafetyCar`, `SessionStatus`, `Drs`, `Other`), `flag` (`GREEN`, `YELLOW`, `DOUBLE YELLOW`, `RED`, `CHEQUERED`, `CLEAR`, `BLUE`, …), `scope`, `message` (e.g. "SAFETY CAR DEPLOYED", "VIRTUAL SAFETY CAR ENDING") |

Facts that shape the plan:

- No round number: round = index among non-cancelled race sessions of the year, by `date_start`.
- 2026 has two cancelled races and duplicate meeting names (two "Bahrain Grand Prix" meetings,
  one at Kuala Lumpur). Slugs must be de-duplicated (see below).
- `meeting_key` ranges aren't in calendar order (2025 British GP is 1277, after Abu Dhabi 1276).
  Filter by exact session keys, never by key ranges.
- `starting_grid` returned nothing for 2025 Abu Dhabi; use the pre-start `position` rows.
- Abu Dhabi 2026 (`session_key` 11436) is on 6 Dec 2026: the current season is still live.
- No rate-limit headers came back. OpenF1 documents limits for unauthenticated use (a few
  requests per second, a few dozen per minute), so the client throttles (below).

### Server modules

- `src/lib/openf1/` (`import 'server-only'`): `openf1Fetch(endpoint, params)` builds the query
  (supports repeated keys and `>` / `<` comparisons), runs at most 3 requests at once with a
  ≥350 ms gap between starts, retries 429 and 5xx up to 3 times with backoff (honouring
  `Retry-After`), parses with the endpoint's Zod schema and returns our types. One
  `get<Endpoint>()` per endpoint. Raw `location` / `intervals` / `laps` responses are not cached
  individually (only processed results are), so no "items over 2MB can not be cached" warnings.
- `src/lib/data/` (`server-only`): the cached getters the routes call. Each has
  `'use cache'`, `cacheLife`, `cacheTag`:
  - `getSeasonYears()`: 2023 to the current UTC year, keeping years with at least one race
    session; `cacheLife('days')`, tag `seasons`.
  - `getSeason(year)`: `sessions` + `meetings` + winners (`session_result?position=1` and
    `drivers` for the season's race keys whose `date_end` has passed, two requests) →
    `Race[]` with each race's status (see Statuses: "finished" needs `date_end` ≥ 3 h ago
    **and** a P1 row in that `session_result` response, so the rule costs no extra request).
    The "now" it compares against is read inside the cache scope, so it is frozen into the
    entry and refreshed on revalidation. `cacheLife('max')` once every race of the year is
    finished or cancelled, `cacheLife('hours')` otherwise (revalidate 1 h, expire 1 day); tag
    `season-<year>`. 4 OpenF1 requests per season.
  - `getLatestRace()`: the finished race with the greatest `date_end` from
    `getSeason(currentYear)`, falling back to `getSeason(currentYear - 1)` when the current
    year has none. `cacheLife('hours')`, tag `latest-race`. No extra OpenF1 request.
    **How fast a new race appears:** a race becomes finished 3 h after `date_end` (if OpenF1 has
    its result by then); the hourly cache then picks it up on the next revalidation, and the
    stale entry is served once while it refreshes. So a new race becomes "latest" on `/` and
    behind `/races/latest/replay` about **3–5 hours after the chequered flag**, with no
    redeploy. Its replay isn't prerendered (the build had an older latest race); its first
    visitor triggers the build, like any other race.
  - `getRace(year, slug)`: looks up `getSeason(year)`; no extra request.
  - `getRaceResult(sessionKey)`: `session_result` + `drivers` → `ClassificationRow[]`;
    `cacheLife('max')`, tag `race-<sessionKey>`. Only called for finished races.
  - `getReplayTimeline(sessionKey)`: builds the timeline below; `cacheLife('max')`, tag
    `replay-<sessionKey>`. Throws a typed `NotReplayableError` (not cached, since a throw isn't
    a cache entry) unless the race is finished by the rule above **and** the data is complete:
    every classified finisher has `laps` up to its `number_of_laps` and a non-empty `location`
    series. That way a timeline built from half-published data is never cached for a year.
- `src/lib/season/` (pure, tested): slug, round, local date, race status
  (`cancelled | upcoming | pending | finished`) with "now" passed in, and `pickLatestRace`.
- `src/lib/track/` (pure, tested): outline and projection (below).
- `src/lib/replay/` (pure, client-safe, tested): `ReplayTimeline` types, the builder
  (`buildReplayTimeline(inputs)`, used only by `src/lib/data`) and the sampling helpers the
  player uses. Its barrel must not import anything server-only.

Shapes (our types, not OpenF1's):

```ts
interface Race {
  year: number;
  round: number;
  slug: string;
  sessionKey: number;
  meetingKey: number;
  circuitKey: number;
  name: string;
  circuit: string;
  country: string;
  countryCode: string;
  startsAt: string;
  endsAt: string;
  gmtOffset: string;
  status: 'cancelled' | 'upcoming' | 'pending' | 'finished'; // finished = replayable
  winner?: { code: string; name: string; teamColour: string };
}
```

Slug: `meeting_name` without "Grand Prix", kebab-cased, accents stripped ("São Paulo Grand
Prix" → `sao-paulo`, "Abu Dhabi Grand Prix" → `abu-dhabi`). If two non-cancelled races of a year
share a slug, both get `-<location>` appended (`bahrain-sakhir`, `bahrain-kuala-lumpur`).
Cancelled races get no slug.

### Replay timeline: how it is built

Inputs per race (about 30 OpenF1 requests, ~95 MB downloaded, processed one driver at a time so
memory stays low): `drivers`, `laps`, `position`, `intervals`, `stints`, `pit`, `race_control`,
`session_result`, and `location` for each driver (whole race, per driver).

1. **Time window.** `t0` = earliest lap-1 `date_start` (lights out) − 10 s; if lap 1 starts are
   null, use the first `position` change after `session.date_start`. End = latest
   `date_start + lap_duration` of any driver's final lap + 10 s. All times in the timeline are
   seconds from `t0`.
2. **Track outline** from the race's own data: the fastest lap (`laps`, smallest
   `lap_duration`, not a pit-out lap) of any driver, cut from that driver's location samples
   between its `date_start` and `date_start + lap_duration`. Drop duplicate points, smooth (3-
   point moving average), close the loop, resample every 5 m by arc length. Origin (distance 0)
   is the point nearest the location at the lap's `date_start` (the timing line). Then rotate to
   the outline's principal axis so the long side is horizontal (better on wide and narrow
   screens), flip y (SVG y points down) and scale into a 1000-unit-wide viewBox. Output: the
   resampled points (for car placement), a simplified SVG path `d` (Ramer-Douglas-Peucker to
   ~300 points, 1 decimal) for drawing, the viewBox, track length in metres, and a start/finish
   tick angle.
3. **Car progress.** For each driver, project every location sample onto the outline: nearest
   segment, searching from 50 m behind to max(300 m, 100 m/s × time since the last sample) ahead
   of the previous sample's projection (so hairpins and circuits that run close to themselves,
   like Suzuka's crossover, don't jump; ±300 m snapped to the wrong side of a hairpin in tests).
   Measured lengths run ~1% short of official ones; anchoring uses our own length. A grid slot
   can sit ahead of the timing line, so lap 1 isn't always a full length. Unwrap to cumulative race
   distance: add one track length each time the projection wraps past the line. Anchor to the
   timing data: at lap _n_'s `date_start` (n ≥ 2) the cumulative distance is exactly
   (n − 1) × length; spread the correction linearly between anchors. Enforce non-decreasing
   distance, smooth (5-sample moving average), then resample at **1 Hz** by linear
   interpolation. After a driver retires (DNF: the end of their last completed lap, or their
   last moving sample, whichever is later) the series stops.
4. **Tower data.** Positions: `position` change events as `[t, driverNumber, position]`, grid
   order from the pre-start rows. Gaps: each driver's `gap_to_leader` stepped onto a shared 4 s
   grid, in tenths of a second; lapped values (`"+1 LAP"`) stored as negative lap counts
   (`-1`); null as `null`. The interval shown is derived on the client as the difference to the
   car ahead (both numeric) or "+n Lap", so we don't send it twice. Laps: each driver's lap
   start times. Stints: `[driver, lapStart, lapEnd, compound]`. Pits: `[driver, t, laneSeconds]`.
   Track status periods from `race_control` (`SafetyCar` messages and `Flag` `RED`/`GREEN`/
   `CHEQUERED` with `scope` `Track`): `[from, to, 'sc' | 'vsc' | 'red']` plus the chequered
   time. Final classification from `session_result` (position, dnf, dns, dsq) for the end state.
5. **Encoding.** Plain JSON, integers where possible: progress per driver as metres,
   delta-encoded (first value absolute, then differences); times in tenths of a second; gaps in
   tenths. A `version: 1` field lets the client reject an old shape.

```ts
interface ReplayTimeline {
  version: 1;
  sessionKey: number;
  t0: string; // ISO time of replay t = 0
  duration: number; // seconds
  lightsOut: number; // seconds from t0 (10)
  totalLaps: number;
  track: {
    length: number;
    step: 5;
    points: number[];
    path: string;
    viewBox: [number, number, number, number];
    startAngle: number;
  };
  drivers: {
    number: number;
    code: string;
    name: string;
    team: string;
    colour: string;
    marker: 'solid' | 'ring';
  }[];
  progress: Record<number, number[]>; // metres, 1 Hz, delta-encoded
  laps: Record<number, number[]>; // lap start times, tenths
  positions: [number, number, number][]; // [t tenths, driver, position]
  gaps: { step: 40; values: Record<number, (number | null)[]> }; // tenths; negative = laps down
  stints: [number, number, number, Compound][];
  pits: [number, number, number][];
  trackStatus: [number, number, 'sc' | 'vsc' | 'red'][];
  chequered: number;
  classification: {
    driver: number;
    position: number | null;
    status: 'finished' | 'dnf' | 'dns' | 'dsq';
  }[];
}
```

**Payload target** for a ~95-minute race with 20–22 cars: ≤ 500 KB of JSON, ≤ 160 KB gzipped
(progress ~350 KB, gaps ~90 KB, the rest ~30 KB). Hard cap 1.5 MB raw for red-flagged races
(Vercel function responses must stay under 4.5 MB).

### Playback on the client

- `useReplayTimeline(sessionKey)`: **TanStack Query** (`@tanstack/react-query`, stage 10)
  `useQuery` with key `['replay', sessionKey]`. The query function fetches
  `/api/replays/<sessionKey>`, checks `version`, and decodes deltas once into `Float32Array`s,
  so the cache holds decoded, immutable data. `staleTime: Infinity` (a finished race never
  changes); `gcTime` 10 minutes, so going back to a race reuses its timeline without keeping
  every visited race in memory. Retry: network errors and 5xx up to 2 times with backoff; never
  404 or 409 (they won't change within the visit). The loading copy below reads `isPending`,
  `fetchStatus` and how long the request has run; **Try again** calls `refetch()`. It is the only
  data the browser fetches; everything else comes from Server Components and `'use cache'`.
- **QueryClient:** `src/components/providers/QueryProvider` (`'use client'`) creates the client
  once per mount with `useState(() => new QueryClient(...))`, never at module level (same reason
  as the Zustand store). The root layout wraps `children` in it, so the layout stays a server
  component. Read `node_modules/next/dist/docs/app/guides/client-side-data-fetching/tanstack-query.md`
  first. No server prefetch or `HydrationBoundary` for the timeline: keeping it out of the page
  payload is the point of the route handler.
- **Hover prefetch:** links to a replay (**Watch replay**, on the race page and the latest race hero) call
  `queryClient.prefetchQuery` with the same query options on pointer enter and focus (shared
  `replayTimelineQuery(sessionKey)` options in `src/lib/replay/`), so the download often starts
  before the click. Lands with the replay page in PR 2.
- **Player state: a Zustand store** (`zustand` added in stage 10), `src/state/replay/`
  (`replayStore.ts`, `ReplayStoreProvider.tsx`, `index.ts`). It replaces the props and context
  the controls, tower, map and header would otherwise pass around.
  - **Per mount, never a module singleton** (the server would share it across requests):
    `createReplayStore(init)` uses `createStore` from `zustand/vanilla`; `ReplayStoreProvider`
    (client) creates it once with `useState(() => createReplayStore(...))` and puts it in
    context; `useReplayStore(selector)` reads it with `useStore` and throws outside the
    provider. `ReplayPlayer` renders the provider keyed by `sessionKey`, so each replay page
    mount, and every switch to another race, starts with a fresh store.
  - **State:** `playing`, `speed` (default 10), `gapMode` (`'interval' | 'leader'`),
    `highlighted` and `pinned` driver numbers, `ended`, and `tower` (the derived tower rows,
    lap, track status and race-clock seconds, rounded to whole seconds).
  - **Actions:** `play()`, `pause()`, `toggle()`, `setSpeed(speed)`, `stepSpeed(direction)`,
    `seek(t)`, `seekLap(direction)`, `setGapMode(mode)`, `highlight(driver | null)`,
    `togglePin(driver)`, `unpin()`, `restart()`, and `syncTower(view)`.
  - **Not in the store's state:** the replay time and car x/y. Those stay on a
    `MotionValue<number>` driven by `requestAnimationFrame` (below). The store holds the clock
    object as a non-reactive field set once at creation (`clock`, never replaced), and
    `seek(t)` / `restart()` call `clock.set(t)` imperatively. Nothing calls `set()` per frame.
  - **The 4 Hz tower updates go through the store** (`syncTower`), because the tower, lap
    counter, race clock, status chip and scrubber all read them. `syncTower` compares the new
    view with the current one and only calls `set()` when something visible changed, so at
    1× most ticks are no-ops.
  - **Conventions (as in Money Manager):** never call `useReplayStore()` without a selector; a
    single value is a plain selector (`useReplayStore(s => s.speed)`); more than one value is
    one call with `useShallow` from `zustand/react/shallow`
    (`useReplayStore(useShallow(s => ({ playing: s.playing, toggle: s.toggle })))`); name the
    selector and `set` callback parameter `s` (`set(s => ({ speed: ... }))`). Stores live in
    `src/state/<name>/` with an `index.ts`; `~/state` joins the `import-x/order` pathGroups in
    `eslint.config.mjs` next to hooks / lib / constants.
- `useReplayClock({ duration })`: one `requestAnimationFrame` loop advancing the clock
  `MotionValue<number>` (replay seconds) by `delta × speed` while `playing`. It reads `playing`
  and `speed` from the store API (`useReplayStoreApi()` returns it from context; the loop uses
  `getState()` and `subscribe`, so it never re-renders), pauses when the
  tab is hidden, and calls `pause()` plus sets `ended` at the end. Every 250 ms of wall time it
  runs `towerAt` and passes the result to `syncTower`.
- Car position at time _t_: distance by **monotone cubic (Fritsch-Carlson) interpolation** of the
  1 Hz series (smooth speed, never runs backwards), then `distance mod length` → index into the
  5 m outline points with linear interpolation between neighbours. The car always sits on the
  drawn line, so corners look right even though we only send 1 sample a second.
- Tower state at _t_: last position event ≤ t per driver (binary search), ties keep the previous
  order; gap = value at `floor(t / 4)`; tyre from the stint covering the driver's current lap;
  PIT while `t` is within a pit's `[t, t + laneSeconds]`; OUT after the driver's series ends.
  The tower reaches React through `syncTower` in the store (4 Hz, only on change), not every
  frame. After `chequered`, order comes from `classification`. A seek runs `towerAt` at once
  (no wait for the next tick) and marks the commit as a jump so rows skip layout animation for
  seeks of more than 30 s.
- Lap counter: the current leader's lap (`laps` starts ≤ t), capped at `totalLaps`.
- Pure helpers in `src/lib/replay/` (`distanceAt`, `pointAt`, `towerAt`, `lapAt`,
  `trackStatusAt`), each unit-tested.

### Routes and rendering

| Route                           | Static shell                                                                                  | Cached                                                                                                                                                         | Streams behind `<Suspense>`                                                                                           | `generateStaticParams`                                                                                                                          | Client components                                                                        |
| ------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `/`                             | Header, intro, latest-race hero and card grid (all cached, so the whole page is in the shell) | `getSeasonYears()`, `getLatestRace()` and `getSeason(latest)` (`hours` while the season is live): the hero link and calendar refresh hourly without a redeploy | Nothing (no params or request data)                                                                                   | n/a                                                                                                                                             | `LatestRaceHero` (entrance), `SeasonTabs` (layoutId indicator), `RaceCard` (hover, draw) |
| `/races/[year]`                 | Header, intro, skeleton                                                                       | `getSeason(year)`: `max` for past seasons, `hours` for the current one                                                                                         | `SeasonCalendar` (awaits `params`) with a grid skeleton                                                               | all of `getSeasonYears()` (4)                                                                                                                   | as above                                                                                 |
| `/races/[year]/[slug]`          | Back link frame, hero skeleton, podium and table skeletons                                    | `getRace`, `getRaceResult` (`max`)                                                                                                                             | `RaceHero`, `Podium`, `Classification` (each awaits `params`)                                                         | `[await getLatestRace()]`, worked out at build time; every other race gets the App Shell instantly and is upgraded by ISR after its first visit | `RaceOutline` (draw), `Podium` (entrance)                                                |
| `/races/[year]/[slug]/replay`   | Top bar frame, map frame, disabled controls, tower skeleton                                   | `getRace` for the title and `sessionKey`                                                                                                                       | `ReplayHeader` and `ReplayPlayer` (awaits `params`, then renders the client player with the timeline URL and outline) | the latest race at build time                                                                                                                   | `ReplayPlayer` and everything under it (store provider, map, tower, controls)            |
| `GET /api/replays/[sessionKey]` | n/a                                                                                           | `getReplayTimeline(sessionKey)` (`max`)                                                                                                                        | n/a                                                                                                                   | the latest race's session key at build time: its timeline is built during the build                                                             | n/a                                                                                      |
| `GET /races/latest/replay`      | n/a                                                                                           | `getLatestRace()` (`hours`)                                                                                                                                    | n/a                                                                                                                   | none (no params)                                                                                                                                | n/a                                                                                      |

- Pages never `await params` above a `<Suspense>`; the skeleton of each boundary matches the
  final layout. `loading.tsx` is not used, so boundaries sit inside the layout.
- `generateMetadata` on race and replay pages uses the cached `getRace` ("Abu Dhabi Grand Prix
  2025 · Race Replay"; replay: "Replay: Abu Dhabi Grand Prix 2025 · Race Replay").
- `instant = true` on the calendar and race pages to have the dev overlay flag anything that
  would block a navigation.
- Replay page preloads the timeline with `ReactDOM.preload(url, { as: 'fetch', crossOrigin:
'anonymous' })` so the download starts with the HTML, not after hydration.
- **Why a route handler and not props** (README material): the ~500 KB timeline stays out of
  the page's RSC payload and prefetches, the page shell and ISR stay cheap, the browser can cache
  the JSON (`immutable`), and the later comparison page can reuse it. The handler awaits
  `params` and calls `getReplayTimeline`; it sets `export const maxDuration = 300` (first build
  of a race can take ~30–60 s with throttling), returns 404 for unknown keys and 409 with a JSON
  message for races that aren't replayable yet. For keys not in `generateStaticParams`, the
  server-developer checks on the Vercel preview that the second request is served from cache
  (`x-vercel-cache: HIT` or `x-nextjs-cache: HIT`) and not rebuilt; if not, set
  `Cache-Control: public, s-maxage=31536000, immutable` explicitly.
- **Latest race alias `/races/latest/replay`** (README and sharing link that never goes stale):
  a GET route handler at `src/app/races/latest/replay/route.ts` (the static `latest` segment
  wins over `[year]`; `[year]` must be numeric anyway). It reads only `getLatestRace()`, no
  request data, and returns `new Response(null, { status: 307, headers: { Location:
'/races/2026/qatar/replay' } })` with a relative `Location`. Because it uses only cached data,
  Next.js prerenders it at build and revalidates it with the `hours` lifetime of
  `getLatestRace`, so the alias moves to a new race on the same 3–5 hour timetable as `/`.
  Why not the alternatives (checked in the bundled docs): `redirect()` in a page under Cache
  Components becomes a client-side `<meta>` redirect once the shell has streamed (guides/
  streaming.md, "Status codes"), not a real HTTP redirect; `next.config` `redirects` are fixed
  at build and can't follow a new race; a Proxy would run on every request and call the
  lookup each time. 307 (temporary), not 308, because the target changes. The
  server-developer checks after `npm run build` that the prerendered response keeps the 307
  status and `Location` header. If it doesn't, build an absolute URL from `request.url` (that
  makes the handler request-time; the lookup is still cached, so the cost is one cheap function
  run per hit).
- `/` links to the replay URL directly (not the alias), so a click doesn't cost a redirect;
  the README uses the alias.
- OpenF1 call budget: build ≈ 4 seasons × 4 + the latest race × ~33 ≈ 50 requests. Runtime:
  ~33 per newly visited race per deployment, ~2 per newly visited race page, ~4 per current-season
  revalidation (hourly at most, and only when visited).
- `not-found.tsx` at the root for unknown years, slugs and replays of races that aren't
  finished.

## Stages

1. **OpenF1 client** (server): `src/lib/openf1/` with `openf1Fetch` (query building with
   repeated keys and comparisons, throttle, retry), Zod schemas and getters for `sessions`,
   `meetings`, `drivers`, `session_result`, `laps`, `location`, `position`, `intervals`, `stints`,
   `pit`, `race_control`. Small JSON fixtures trimmed from real responses in
   `src/lib/openf1/fixtures/`. Tests: schema parsing (including `"+1 LAP"` and null gaps, null
   `team_colour`), query building, retry on 429.
2. **Season data and latest race** (server): `src/lib/season/` (slug with de-duplication,
   round, local date, status with "now" passed in, `pickLatestRace`) and `src/lib/data/`
   `getSeasonYears`, `getSeason`, `getLatestRace`, `getRace`, `getRaceResult` with
   `'use cache'`, `cacheLife`, `cacheTag`. Tests for slugs (accents, duplicates, cancelled),
   rounds with cancellations, every status at its boundary times (`date_start`, `date_end`,
   `date_end + 3 h` with and without a P1 result), and `pickLatestRace` (picks the greatest
   `date_end` among finished races, skips pending and cancelled ones, falls back to the
   previous season when the current one has none finished).
3. **Track geometry** (server): `src/lib/track/` `buildOutline(samples, lap)` and
   `projectSamples(outline, samples)` per "How it is built" steps 2–3. Tests with a synthetic
   circle and an L-shaped track (resample spacing, origin, wrap unwrapping, windowed search
   not jumping across a near-touching section).
4. **Circuit outlines for cards** (server): committed `src/data/circuits.json` keyed by
   `circuit_key` (path, viewBox, start angle), written by `scripts/data/circuits.mts` (uses
   stages 1 and 3: for each circuit, the most recent finished race's fastest lap, 2 requests per
   circuit), and `getCircuitOutline(circuitKey)` in `src/lib/track/` (returns `undefined` for
   a circuit not in the file, so a new venue renders a card without an outline until the
   script is re-run). Adds `npm run data:circuits`.
5. **Replay builder** (server): `src/lib/replay/` types and `buildReplayTimeline(inputs)`
   (steps 1, 4, 5), and `getReplayTimeline(sessionKey)` in `src/lib/data/` with the
   finished-and-complete check. Tests with a trimmed fixture race (3 drivers, 3 laps): window,
   lap anchors (AC12), retirement, lapped gap encoding, track status periods, delta encoding
   round-trip, `NotReplayableError` for incomplete data; payload size on the real latest race
   logged (not asserted in CI).
6. **Replay route handler and latest alias** (server): `src/app/api/replays/[sessionKey]/route.ts`
   with `generateStaticParams` (the latest race's session key at build time), `maxDuration`,
   404 / 409 responses; `src/app/races/latest/replay/route.ts` (307 to the latest race's replay
   URL). Verified with `npm run build` (both appear as prerendered) and `curl -i` of each on
   `npm run start` (alias keeps status 307 and `Location`).
7. **Visual foundation** (app): Night broadcast fonts (Barlow Semi Condensed, Geist, Geist Mono
   via `next/font/google`) and colour tokens in `src/styles/index.css`, `MotionProvider` client
   leaf in `src/components/ui/` wrapping the root layout, `SiteHeader`, `SiteFooter`
   (disclaimer), focus-ring utility, `Skeleton`, `SegmentedControl`, `Button`. Root
   `not-found.tsx`. Add one line to the Motion section of `CLAUDE.md`: "Exception: Motion's
   `pathLength` may draw small SVG outlines (cards, race hero, loader); nothing else animates
   stroke or layout properties."
8. **Season calendar** (app): `src/app/page.tsx`, `src/app/races/[year]/page.tsx`;
   `src/components/calendar/` `LatestRaceHero`, `SeasonTabs`, `SeasonCalendar`, `RaceCard`,
   `CircuitOutline`, `CalendarSkeleton`. Metadata.
9. **Race page** (app): `src/app/races/[year]/[slug]/page.tsx`; `src/components/race/`
   `RaceHero`, `Podium`, `Classification`, skeletons; `generateStaticParams` (latest race),
   `generateMetadata`.
10. **Playback engine and player store** (app): add `zustand` and `@tanstack/react-query` to
    `dependencies`; `QueryProvider` in the root layout; `replayTimelineQuery` options and
    `useReplayTimeline` on `useQuery` (tests with a fresh `QueryClient` per test and a mocked
    `fetch`: decodes once, 404/409 not retried, 5xx retried, version mismatch errors); add `~/state`
    to the `import-x/order` pathGroups in `eslint.config.mjs` (with hooks / lib / constants).
    `src/lib/replay/` sampling helpers (`decodeTimeline`, `distanceAt` with monotone cubic,
    `pointAt`, `towerAt`, `lapAt`, `trackStatusAt`); `src/state/replay/` (`createReplayStore`,
    `ReplayStoreProvider`, `useReplayStore`, `useReplayStoreApi`); hooks
    `src/hooks/useReplayTimeline/` and `src/hooks/useReplayClock/`. Unit tests for every helper
    (ends of the race, exact sample times, laps down, ties, after retirement), for every store
    action (`toggle`, `setSpeed` / `stepSpeed` clamping at 1× and 60×, `seek` and `seekLap`
    calling `clock.set` with clamped times, `restart`, `highlight` / `togglePin` / `unpin`,
    `syncTower` not calling `set` when nothing changed), and that two providers get separate
    stores.
11. **Replay page and track map** (app): `src/app/races/[year]/[slug]/replay/page.tsx`;
    `src/components/replay/` `ReplayPlayer` (renders `ReplayStoreProvider` keyed by
    `sessionKey`), `ReplayHeader`, `TrackMap`, `CarMarker`, `ReplayLoader`, `ReplaySkeleton`,
    `generateStaticParams` (latest race). Cars move when playing (temporary Play button allowed
    until stage 13).
12. **Timing tower** (app): `TimingTower`, `TowerRow`, `TyreBadge`, gap-mode
    `SegmentedControl`, row hover / focus / pin highlight synced with the map through the store,
    layout animation.
13. **Playback controls** (app): `PlaybackControls` (play/pause, the centred Play overlay, speed
    radio group, scrubber with lap ticks and track-status bands), lap counter, race clock,
    `TrackStatusChip`, keyboard shortcuts and the shortcuts disclosure, end-of-race state,
    mobile sticky controls. All read and act through the store.
14. **README** (app): "How it's rendered" section with the routes table above in plain words
    (including the latest-race lookup, its hourly refresh and the 307 alias), the replay data
    pipeline (fetch → project → anchor → 1 Hz → encode, with sizes), the player state split
    (Zustand for UI state, a motion value for the per-frame clock), the OpenF1 call budget, and a
    "Watch the latest race" link to `/races/latest/replay` on the deployed site.

## Acceptance criteria

Calendar

- **AC1** `/` shows the latest season with at least one finished race (2026 today): heading
  "2026 Season", one card per race session in date order, with the right round numbers
  (cancelled races don't take a round number).
- **AC2** The season switcher lists 2023–2026; each tab navigates to `/races/<year>`, the
  current one has `aria-current="page"`, and the underline slides to it (motion on).
- **AC3** Finished race cards show round, local date, Grand Prix name, circuit and country,
  circuit outline and winner code with team colour, and link to `/races/<year>/<slug>`.
  Upcoming races show "Upcoming", pending races "Results soon", cancelled races "Cancelled", and
  none of those is a link.
- **AC4** `/races/2022` and `/races/abc` show the not-found page.
- **AC5** With motion on, cards fade and rise in as they scroll into view and their outlines
  draw; hover or keyboard focus lifts the card, tints the outline in the winner's colour and
  runs a dot round it once. With reduced motion, outlines are fully drawn and nothing moves.

Latest race

- **AC6** `/` shows the Latest race hero for the finished race with the greatest `date_end`
  (2026 Qatar Grand Prix today), with its date, winner and outline; **Watch replay** goes to
  that race's replay page.
- **AC7** A race in progress, or ended less than 3 hours ago, or without a P1 row in
  `session_result`, is never the latest race and shows "Results soon" (unit tests in stage 2
  with a fixed "now"; on the live site, 2026 Abu Dhabi on 6 Dec stays "Upcoming" then
  "Results soon" until it qualifies).
- **AC8** `GET /races/latest/replay` responds `307` with `Location` set to the latest race's
  replay URL, and following it opens that replay. After a new race becomes finished, `/` and the
  alias point at it within about 5 hours of the chequered flag with no redeploy (README states
  this; checked by the `cacheLife` in code review, not by waiting).
- **AC9** `npm run build` output lists the latest race's race page, replay page and
  `/api/replays/<its session key>` as prerendered.

Race page

- **AC10** `/races/2025/abu-dhabi` shows "Round 24 · 7 Dec 2025", "Abu Dhabi Grand Prix", the
  circuit and country, the circuit outline, the podium (P1 Verstappen, per `session_result`)
  and a 20-row classification matching OpenF1's `session_result`, with "+1 Lap" for lapped cars
  and DNF / DNS / DSQ labels where they apply.
- **AC11** **Watch replay** appears on every finished race's page and goes to the replay page.
  A direct URL to an upcoming or pending race shows "Replay available a few hours after the
  race." with no podium or table. An unknown slug shows the not-found page.
- **AC12** A race not listed in `generateStaticParams` (e.g. `/races/2023/monaco`) responds with
  its skeleton immediately and streams the content in; a second visit after the first is served
  without the skeleton (ISR upgrade, checked on `npm run build && npm run start`).

Replay data

- **AC13** `GET /api/replays/<latest session key>` returns a `version: 1` timeline whose JSON is
  ≤ 500 KB raw and ≤ 160 KB gzipped.
- **AC14** `GET /api/replays/<other finished race>` builds on first request (under 300 s) and
  the next request is served from cache without calling OpenF1. Unknown keys return 404; a race
  that isn't finished, or whose OpenF1 data is incomplete, returns 409 and nothing is cached
  for it.
- **AC15** No raw OpenF1 response reaches the browser: the replay page's network log shows only
  same-origin requests, and the timeline contains only the fields in `ReplayTimeline`.
- **AC16** At every lap start in `laps`, the replay's car for that driver sits within 50 m of
  the start/finish line (unit test against the builder output on the fixture race).

Replay player

- **AC17** The replay page opens paused, 10 s before lights out, with every car on the grid,
  the tower in grid order, "Lights out in 0:10", speed 10× selected and a large Play button over
  the map. It never autoplays.
- **AC18** Playing moves every car smoothly along the drawn track line (never off it, never
  backwards), at the selected speed; 1× matches wall-clock time (60 s of replay in 60 s ± 1 s).
- **AC19** Each speed (1×, 2×, 5×, 10×, 30×, 60×) can be chosen by mouse and by arrow keys in the
  radio group; playback rate changes without a jump in car positions.
- **AC20** The tower order at any time matches OpenF1 `position` data at that time; rows animate
  to their new places (motion on) and jump (reduced motion). Gap and interval values match
  OpenF1 `intervals` to within 0.2 s at the same time; lapped cars show "+1 Lap".
- **AC21** Tyre badges match `stints` for the driver's current lap; "PIT" shows while a car is in
  the pit lane per `pit` and its map dot is dimmed; retired cars show "OUT" at the bottom and
  their dot fades out.
- **AC22** The lap counter shows the leader's lap ("Lap 23 / 58") and the status chip shows
  Safety Car, VSC, red flag and chequered flag at the times `race_control` gives (check on a
  race with a Safety Car, e.g. 2025 Mexico City VSC on laps 70–71).
- **AC23** The scrubber seeks anywhere, including both ends; it has one tick per lap and
  coloured bands for Safety Car / VSC / red-flag periods; its `aria-valuetext` reads
  "Lap n of N, h:mm:ss".
- **AC24** Keyboard: Tab reaches back link, play, speed, scrubber, gap toggle, shortcuts
  disclosure and every tower row with a visible focus ring; Space, ← / →, Shift + ← / → and
  `,` / `.` do what the shortcuts list says.
- **AC25** Hovering or focusing a tower row enlarges that car and shows its code on the map;
  clicking pins it, Escape or a second click unpins.
- **AC26** At the end, playback stops, the tower shows the official classification, the chip
  reads "Chequered flag" and the button reads "Replay from start".
- **AC27** While the timeline loads the map shows the drawing outline and "Loading replay…",
  after 4 s the first-build message, and on a failed request "Couldn't load this replay." with a
  working **Try again**.
- **AC28** Playback holds 60 fps on a mid-range laptop at 60× (Chrome performance panel: no
  long tasks over 50 ms during steady playback). React DevTools Profiler shows no commits per
  animation frame: commits come only from user actions and tower changes (at most 4 a second).
- **AC29** Player state is per page: play a race at 30× with a driver pinned and Leader mode
  on, then go to another race's replay (back to the season, pick another race): it opens paused,
  at 10×, Interval mode, nothing pinned, on its grid. Browser back to the first race also starts
  fresh. (Unit test: two `ReplayStoreProvider`s don't share state.)
- **AC30** Store code follows the conventions: no `useReplayStore()` call without a selector,
  multi-value reads use `useShallow`, selector and `set` parameters are named `s`, the store
  lives in `src/state/replay/`, no store is created at module level, and nothing calls the
  store's `set` from the animation-frame loop except through `syncTower` (code review).

General

- **AC31** Every page works at 375px with no sideways scrolling; long names wrap.
- **AC32** No official F1 logos, marks or typefaces anywhere; the footer disclaimer shows on
  every page. Fonts are Barlow Semi Condensed, Geist and Geist Mono only.
- **AC33** `npm run typecheck`, `lint`, `format:check`, `npx vitest run` and `npm run build`
  pass; the build reports no blocking-route or prerender errors.
- **AC34** The README explains the rendering choice for each route, the latest-race alias and
  its refresh time, the replay pipeline and the player state split. `CLAUDE.md` has the
  `pathLength` exception line.

## QA notes

- Races to test: the latest race; one with a Safety Car and a red flag (2024 São Paulo: rain,
  red flag, long stoppage); one with DNFs on lap 1; one with lap-1 `date_start` null if one exists;
  Monaco (tight hairpins, cars close together); Suzuka (figure-of-eight crossover: cars must not
  jump between the crossing sections); Las Vegas (night race, `date_start` crosses midnight UTC
  vs local date); a 2026 race with 22 cars.
- Red flag: cars sit in the pit lane for a long time; they should show as dimmed "PIT" or
  stationary, not drift; the scrubber band marks it so it can be skipped.
- Pit-lane starts and cars starting from the pit lane (no grid slot): appear at the pit exit
  area, tower shows them last.
- Lapped cars and unlapping under Safety Car; the leader changing during pit stops.
- Retirement then car still reporting location (driving back to the garage).
- Driver swaps mid-season (2025 Tsunoda / Lawson): colours and teams come from that race's
  `drivers` rows, not a season-wide list.
- Teammate markers (solid vs ring) visible at both sizes; 2026 Cadillac and Audi colours.
- Scrub to exactly 0 and exactly the end; seek while paused; change speed while scrubbing;
  hold → for a while; switch tab and return (clock paused, no jump).
- Every speed for ~30 s; at 60× the tower reorders don't pile up.
- Upcoming race (2026 Abu Dhabi until 6 Dec): card not linked, direct URL to the race page shows
  the "Replay available…" note, replay URL 404s, API returns 409.
- Latest-race rule around a live weekend: with a fixed "now" in tests, a race in progress, one
  ended 2 h ago, and one ended 4 h ago but with no `session_result` yet are all skipped; the
  previous race stays latest. `curl -i` on `/races/latest/replay` shows 307, not 200 or 308.
- Player store: change speed, pin a driver and switch gap mode, then navigate to another race
  and back; both open with defaults. Rapid Space presses and holding → don't desync the Play
  label from actual playback.
- Season switcher at 375px scrolls inside its row; card text wraps.
- Screen reader: tab names, card link names ("Abu Dhabi Grand Prix, Round 24, winner NOR"),
  scrubber value text, tower list semantics, map `role="img"` with a label naming the race.
- Reduced motion on every page: nothing slides, draws or scales; replay doesn't autoplay.
- OpenF1 down or slow on a cold race: the loader messages and Try again; the calendar still
  serves from the static build.

## Screenshots

| Shot                      | Route                                                            | Viewport | Motion | Steps                                                                            |
| ------------------------- | ---------------------------------------------------------------- | -------- | ------ | -------------------------------------------------------------------------------- |
| home-desktop              | `/`                                                              | desktop  | off    | full page (latest-race hero and calendar)                                        |
| home-mobile               | `/`                                                              | mobile   | off    | full page                                                                        |
| calendar-2024-desktop     | `/races/2024`                                                    | desktop  | off    | none                                                                             |
| card-hover-desktop        | `/`                                                              | desktop  | on     | hover the first finished card, wait 1600 ms                                      |
| race-desktop              | `/races/2025/abu-dhabi`                                          | desktop  | off    | full page                                                                        |
| race-mobile               | `/races/2025/abu-dhabi`                                          | mobile   | off    | full page                                                                        |
| replay-start-desktop      | `/races/latest/replay` (follows the 307)                         | desktop  | off    | wait for `role=button[name='Play']`                                              |
| replay-playing-desktop    | `/races/latest/replay`                                           | desktop  | on     | click Play, choose 30×, wait 4000 ms                                             |
| replay-mid-race-desktop   | `/races/latest/replay`                                           | desktop  | off    | focus scrubber, press End, then ← ×3 (paused near the finish), click a tower row |
| replay-leader-mode-mobile | `/races/latest/replay`                                           | mobile   | off    | focus scrubber, press → ×200, click "Leader"                                     |
| replay-start-mobile       | `/races/latest/replay`                                           | mobile   | off    | full page                                                                        |
| replay-sc-desktop         | `/races/2025/mexico-city/replay`                                 | desktop  | off    | focus scrubber, seek into the VSC band (lap 70)                                  |
| replay-end-desktop        | `/races/latest/replay`                                           | desktop  | off    | focus scrubber, press End                                                        |
| replay-loading-mobile     | replay of a race not prebuilt (e.g. `/races/2023/monaco/replay`) | mobile   | on     | screenshot before data arrives                                                   |
| not-found-mobile          | `/races/2025/nowhere`                                            | mobile   | off    | none                                                                             |

## Open questions

None. All answered on 2 Dec 2026; see Decisions.

## Decisions

User-decided before planning (2 Dec 2026): CV/portfolio showcase, UX first; hosted on Vercel
Hobby with per-PR previews, no static export; no separate backend; OpenF1 fetched and
downsampled on the server and cached, finished races cached long; Next.js 16.5 with Cache
Components, Partial Prefetching and React Compiler, Tailwind 4, `motion/react`, Zod, Vitest;
comparison page, driver modal, OG images and bump chart are later; no official F1 marks;
375px, keyboard and reduced motion required.

Answers to the open questions (2 Dec 2026):

1. **Seasons:** 2023 to the current season, with the season switcher; new seasons appear
   automatically.
2. **Replayable races:** every finished race, built on first visit with an honest loading
   message and instant afterwards. **No fixed showcase race:** the showcase is always the most
   recent finished race the API returns. It is worked out at build time for
   `generateStaticParams` (race page, replay page and replay route handler), shown as the
   Latest race hero on `/`, and reachable at the stable alias `/races/latest/replay` (a 307
   route handler, see Routes and rendering). "Finished" means `date_end` at least 3 hours ago
   and a P1 row in `session_result`. The lookup is cached `hours`, so a new race takes over
   about 3–5 hours after the chequered flag without a redeploy.
3. **Routes:** `/races/[year]`, `/races/[year]/[slug]`, `/races/[year]/[slug]/replay`; `/`
   shows the latest season. Slugs from the Grand Prix name.
4. **Card outlines:** committed `src/data/circuits.json` generated by `npm run data:circuits`.
5. **Visual direction:** A. Night broadcast (Barlow Semi Condensed, Geist, Geist Mono;
   near-black, glass panels, team colours, one signal-red accent).
6. **Timing tower:** the broadcast set: position, driver, interval / gap toggle, tyre, PIT /
   OUT, track-status chip, and flag bands on the scrubber.
7. **Player defaults:** opens paused on the grid, default 10×, speeds 1×, 2×, 5×, 10×, 30×,
   60×. No autoplay.
8. **`pathLength`:** allowed for small SVG outlines only (cards, race hero, loader). Stage 7
   adds a one-line exception to the Motion section of `CLAUDE.md`.
9. **Client state: Zustand**, as in Money Manager. A per-mount store in `src/state/replay/`
   (`createStore` inside a provider, exposed with `useReplayStore(selector)`), keyed by race,
   so switching races starts fresh. It holds playing, speed, gap mode, highlight / pin, ended
   and the 4 Hz tower view (through `syncTower`). The per-frame clock and car positions stay on
   a motion value and `requestAnimationFrame`, never in `set()`. Conventions: always a
   selector, `useShallow` for more than one value, parameters named `s`, `~/state` in the
   import-order pathGroups. `zustand` is added in stage 10.

- **Delivery (2 Dec 2026):** two pull requests. PR 1 is stages 1-9 (data layer, calendar,
  race pages) from `feature/race-replay-mvp`; PR 2 is stages 10-14 (replay player) from a new
  branch off master once PR 1 merges. Each goes through QA, visual QA and code review. The
  `/races/[year]/[slug]/replay` link on the race page and the `/races/latest/replay` alias land in PR 1
  only if their target exists; otherwise PR 2 adds them.
- **Client data fetching (3 Dec 2026):** TanStack Query for the one thing the browser fetches,
  the replay timeline (retries, loading states, reuse between races, hover prefetch). Server
  data stays in Server Components with `'use cache'`; no TanStack Query for it, because moving
  that fetching to the client would lose the static shell, ISR and streaming.
- **Outline orientation (3 Dec 2026):** familiar orientation. A per-circuit rotation/flip table
  (keyed by `circuit_key`) turns each outline to match its usual broadcast map, applied in one
  place in `src/lib/track` so `circuits.json`, race pages and the replay map agree. Checked by
  regenerating `circuits.json` and reviewing a rendered contact sheet of all circuits. Circuits
  not in the table keep the principal-axis fit.
- **Rough position data (3 Dec 2026):** races whose location data is coarse or out of sync
  (e.g. 2026 Hungary, ~1 Hz, up to ~190 m off at lap starts) stay replayable with a note:
  "Approximate positions: this race's tracking data is limited." The timeline carries
  `positionQuality: 'good' | 'approximate'`; the replay page shows the note, and the race page
  shows it too if it can know without building the timeline. AC16's 50 m bound applies to
  `good` races only. Races too coarse to draw at all (2026 Monaco) show the unavailable state.

## Changes during the build

Stage 5 (3 Dec 2026), from testing on real races:

- `getReplayTimeline(sessionKey)` returns `ReplayResult = { ok: true; timeline } | { ok: false;
reason: 'not-found' | 'not-finished' | 'unavailable' }` instead of throwing (errors thrown
  inside `'use cache'` lose their class). Only a timeline that passed the completeness check is
  cached (`cacheLife('max')`, tag `replay-<sessionKey>`).
- OpenF1's free tier allows 3 requests a second and 30 a minute (openf1.org). The throttle also
  caps starts per minute, and location is fetched 5 drivers per request for the replay window
  only, so a race needs ~13 requests and builds in ~14-23 s alone (2026 Qatar: 445 KB raw,
  132 KB gzipped). Concurrent first builds share the per-minute budget and can take over a
  minute.
- Settling window: for 3 days after a race every finisher needs fresh location data (≥ 2
  distinct positions a second); after that, gaps follow lap timing.
- Car placement follows lap timing through data gaps, for cars without location data, and where
  location is shifted in time (> 250 m from the line at a lap start). Impossible jumps are
  dropped, the last lap's end is pinned, disqualified cars end like DNFs, and lap starts are
  capped at the race's lap count (OpenF1 lists the slow lap after the flag).
- The replay outline comes from the quickest lap with fresh data by any driver.
- Long races (Monaco, São Paulo) are ~525 KB raw but under 160 KB gzipped; the gzipped target is
  the one that matters.

Stage 6 (3 Dec 2026):

- `ReplayResult` gains `'failed'` (OpenF1 errors or the 50 s cache-fill limit) → 503 with
  `connection()` so it isn't cached; the client retries it. Incomplete data is a value cached for
  a few minutes, then rechecked; a finished timeline is cached `max`.
- `next.config.ts` sets `experimental.cpus: 1`: one build worker, so one OpenF1 throttle, so the
  build stays inside 30 requests a minute and the latest replay prerenders (~17 s).
- Orientation table: `src/lib/track/orientation.ts` (`MAP_ROTATION`, rotation only, values from
  MultiViewer's published per-circuit map rotations). Madring (153) isn't in it and keeps the
  principal-axis fit. Some viewBoxes are taller than wide; size outlines from `viewBox`.
- The position-quality note shows on the replay page only: the race page can't know the quality
  without building the timeline.
- OpenF1 returned 422 under load on 5-driver location requests: retried like 5xx, and a batch
  that fails twice is split into single-driver requests.
- **Cold builds (user decision):** the player retries a 503 automatically (3 tries over ~2 min)
  with "Lots of people are building replays right now. Retrying…", then **Try again** (stage 10,
  PR 2). Plus a daily **Vercel Cron** (`vercel.json`, Hobby allows one daily job) that pre-builds
  the newest finished races' replays by requesting our own `/api/replays/<key>` URLs one at a
  time, newest first, inside `maxDuration` and the OpenF1 budget, so they land in the route's
  response cache. The cron route checks `Authorization: Bearer ${CRON_SECRET}`; the user sets
  `CRON_SECRET` in Vercel. Each deploy clears built replays until the next run.

Stages 8-9 (3 Dec 2026):

- Past seasons' calendar pages and race pages revalidate at 1 day, not `max`: the nested season
  lookups set the lifetime. Accepted; it costs one cached OpenF1 refresh a day per visited page.
- Above-the-fold entrances (podium, classification, calendar) are CSS keyframes, not Motion, so
  they play at first paint instead of after hydration. The race page's client components are
  `CircuitOutline` (moved to `components/ui`, shared by calendar, race page and loader) and,
  since the fix loop, `ResultsErrorBoundary` (`catchError` from `next/error`).
- A `notFound()` inside a Suspense boundary renders the not-found UI on the client after the
  shell has streamed; the page is correct once hydrated.

Fix loop after review and QA (3 Dec 2026):

- The replay route looks its race up with `getRaceBySessionKey(sessionKey)` (`src/lib/data/season.ts`):
  a cached search of the seasons, newest first, with its own lifetime (`max` for a finished
  race, `minutes` otherwise) so the current season's hourly lifetime no longer leaks into the
  route. It replaces the OpenF1 session lookup (`getSession` is gone): an unknown key costs
  nothing once the seasons are cached. On a cold instance an older season's key can cost up to
  4 seasons × 4 requests.
- Replay route lifetimes: a built timeline is `max` (30 d revalidate, 1 y expire, also for the
  current season); a 404 or 409 (not finished, incomplete data) is `minutes`, so it's rechecked
  after a minute. A failed season lookup is `failed` (503, retried), like a failed build.
- The cron counts only `HIT` and `PRERENDER` as cached; a `STALE` answer rebuilds in the
  background, so it counts as built and the next race waits for the gap.
- When OpenF1 has no lap count for the winner, `totalLaps` is the highest timed lap (the slow
  lap after the flag is untimed).
- One fresh-position check, `lapPositionRate` + `MIN_POSITION_RATE` in
  `src/lib/replay/completeness.ts`, used by the replay build and `scripts/data/circuits.mts`.
- Unknown years and slugs answer 200 with the not-found UI (see stages 8-9); the streamed
  response carries `<meta name="robots" content="noindex">`, checked on `next start`.
- A failed build at runtime (checked on `next start` with OpenF1 blocked, no requests spent):
  the route is ISR (it has `generateStaticParams`), and Next.js stores whatever response an
  ISR render returns, with the lifetime of the lookups it read, so there's no way to return an
  uncached 503 there. `connection()` stops the render instead. Nothing is stored. A stale
  timeline keeps being served, retried every 30 s (`x-nextjs-cache: STALE`, then `HIT` with
  `s-maxage=30`). A key never built gets a bare 500, and the next request tries again. The 503
  only happens when the build itself left the route dynamic. **Decision:** keep ISR. A real 503
  at runtime would mean taking the route out of ISR, which costs the build-time prerender and
  the shared response cache the cron fills. Instead the player (stage 10, PR 2) treats a 500
  from `/api/replays/<key>` like a 503: same auto-retry and "Retrying…" copy. A 404 or 409
  is never retried.
- A replay that can't be built during `next build` no longer makes the route dynamic. When the
  build prerenders a route handler, it keeps only a status under 400 or a 404. Anything else (a
  failed build, or a 409 for incomplete data) turned `/api/replays/[sessionKey]` into `ƒ` for
  the whole deployment (`next/dist/export/routes/app-route.js`). Not even a briefly cached 503
  passes. So `generateStaticParams` builds the latest race's timeline first and lists its key
  only if that worked. Otherwise it lists `0`, a cached 404, because Cache Components needs at
  least one key. The prerender reuses the build's fetch cache, so the timeline still costs one
  set of OpenF1 requests. Checked with OpenF1's replay endpoints failing: `● /api/replays/0`
  (1m / 1h), and the route stays ISR. A normal build gives `● /api/replays/11428` (30d / 1y).
  If the latest race can't be looked up at all, the build fails like the pages do, and the last
  good deployment stays live.
- A race with no lap count from OpenF1 and no timed laps is a data problem (`unavailable`),
  never cached as a replay with an unknown length.
- UI: error boundaries and the results panel (see the race page section); the mobile hero
  outline is a small corner mark; the classification shows code + surname at 375px and fits its
  panel (it was 17px too wide and clipped Points); DNF / DSQ / 0-point cells use the muted text
  colour (8.95:1); both heroes' buttons read **Watch replay**.

Stage 10 (PR 2, 3 Dec 2026):

- Fetching: `replayTimelineQuery` (`~/lib/replay/query`, kept out of the barrel so the server
  doesn't import TanStack Query) retries any 5xx (500 and 503 from a failed build, 504 when
  Vercel hits `maxDuration`) and network errors 3 times, waiting 20 s, 40 s and 60 s; 404, 409
  and a version mismatch are never retried. `useReplayTimeline` returns `phase` ('loading' |
  'retrying' | 'error' | 'ready') and `errorKind`: 'building' shows "Lots of people are
  building replays right now. Retrying…", 'network' shows "Can't reach the server. Retrying…".
- The store holds the decoded timeline and the `clock` motion value, so `useReplayClock()` takes
  no arguments and `ReplayStoreProvider` renders only once the data has loaded. A `finish()`
  action sets `ended` once at the end (the frame loop never calls `set` otherwise).
- Hiding the tab pauses playback; it doesn't resume on return. Before lights out the lap
  counter reads Lap 1. The tower shows the classification from the chequered flag.
- `MotionProvider` moves to `components/providers` beside `QueryProvider` (stage 11).

Stages 11-13 (PR 2, 3 Dec 2026):

- Leaving a replay page resets its store (`useResetReplayOnHide`, a `useLayoutEffect` cleanup),
  so a page Next.js kept alive opens paused on the grid at 10× (AC29), and the clock's frame
  loop stops while hidden. Shortcuts listen only while the page is shown.
- Highlighting: hover, pin, or keyboard focus (`:focus-visible` only, so a mouse click that
  unpins doesn't leave a car highlighted). Other cars dim to 35% on the map.
- Tab order (AC24): the shortcuts disclosure sits under the controls, so Tab reaches it before
  the tower's gap toggle; the DOM order follows the layout.
- The Play button keeps a minimum width, so "Replay from start" widens it once at the end.
  Below `lg` the race clock sits under the scrubber.
- At 375px the skeleton and every loader state use a fixed 282px map panel; the real map
  follows the circuit's shape, so the height can change once when the replay loads (the static
  shell can't know the circuit).

PR 2 fix loop, UI side (3 Dec 2026):

- Desktop: the player fills the screen under the header and the footer sits just below it, so
  the page scrolls a little (supersedes "one screen, no page scroll"; AC32 keeps the footer on
  every page).
- One `ReplayLayout` stays mounted from loader to player; the store is created when the
  timeline arrives (the page, not `ReplayPlayer`, keys the player by session).
- The scrubber's value and value text hold during playback and update on pause, seek and key
  steps (screen readers); a drawn playhead follows the clock, and the clock waits while the
  pointer holds the slider.
- Below `sm` the top bar is two rows; the status chip and race clock have fixed widths. Tower
  rows are opaque and carry a scroll margin so keyboard focus clears the sticky controls.
- An unexpected 4xx other than 404/409 is an error without the incomplete-data copy; 429 is
  retried like a build in progress.

PR 2 fix loop, server side (3 Dec 2026):

- Race control writes "VSC DEPLOYED" / "VSC ENDING" from 2026 (26 deployments in 15 races were
  missed); both wordings are read. A VSC with no ENDING closes when the next period starts:
  2026 Kuala Lumpur's lap-43 VSC turns into a Safety Car on lap 45, which a TRACK CLEAR ends.
- Tower intervals are OpenF1's `interval`, not the difference of two leader gaps (AC20). The
  payload is **version 2**: `gaps.intervals` beside `gaps.values` on the same 4 s steps, both
  delta-encoded run by run (`deltaEncodeGaps`; a null stays null). The player reads
  `REPLAY_VERSION` from `~/lib/replay/types`. Where OpenF1 has no interval, the tower uses the
  difference of the two leader gaps when both are times and the car behind has the larger one,
  else shows none (never "+0.0"). A lapped car's interval follows OpenF1: a time, or "+1 Lap".
  2026 Qatar: 97.9% of intervals within 0.2 s of OpenF1 (was 85%; the rest is the 4 s step),
  476 KB raw and 136 KB gzipped (was 445 KB / 132 KB).
- Tower ties (two cars reporting the same place) keep the order from before the later of the
  two reports, whichever car reports first. The few remaining order differences against
  `position` are events a few milliseconds off the tenth they are rounded to.
