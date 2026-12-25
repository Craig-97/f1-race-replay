# F1 Race Replay

Rewatch any Formula 1 Grand Prix since 2023 as live timing: every car moving round a track map
drawn from real position data, a broadcast-style timing tower that reshuffles as overtakes
happen, tyres, gaps, Safety Car periods, and playback with speed control and a scrubber.

**Live site: [f1-race-replay-xi.vercel.app](https://f1-race-replay-xi.vercel.app)** ·
**[Watch the latest race](https://f1-race-replay-xi.vercel.app/races/latest/replay)**

![The replay player in the rain at São Paulo 2024: rain falling over the track map, the timing tower, and Max Verstappen's driver panel with his stints and lap times](docs/images/replay.png)

Built with Next.js 16 (App Router, Cache Components, React Compiler), React 19, Tailwind CSS 4,
Motion, Zustand and TanStack Query, using data from [OpenF1](https://openf1.org). No database
and no API keys: the last three finished seasons' races are committed as data, and any other is
fetched from OpenF1 and cached by Next.js.

## Screenshots

| Home page                                                                                          | Race page                                                                           |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| ![Home page playing the latest race's opening lap above the season calendar](docs/images/home.png) | ![Race page with the circuit outline, podium and result tabs](docs/images/race.png) |

<p align="center">
  <img src="docs/images/replay-mobile.png" width="250" alt="The replay on a phone: lap, track status, weather, track map and controls">
  <img src="docs/images/panel-mobile.png" width="250" alt="A driver's panel on a phone: tyre stints as chips above the lap table">
  <img src="docs/images/tower-mobile.png" width="250" alt="The timing tower on a phone, with the controls held at the top">
</p>

## Features

- **Live hero**: the latest race's opening lap loops on a large circuit with a top five that
  reorders as places change, a race clock and a pause button. It opens with a skippable
  five-red-lights start, and shows a still frame with reduced motion.
- **Circuit morph**: a race card's circuit outline carries into its race page, in browsers that
  support view transitions.
- **Season calendar** for 2023 to the current season, with a card per round, the winner, and the
  circuit outline drawing itself as the card scrolls in.
- **Race page** with the podium (with the drivers' photos and the places they made up from the
  grid) and a tab for each view of the race, each with its own URL: the full classification; a lap
  chart of every position change; everyone's tyre stints; the fastest laps with their sectors; two
  drivers compared (gap, lap times and the telemetry of their quickest laps); and the championship
  after the race, showing what the weekend changed.
- **The whole weekend**: a switcher above those tabs opens every other session: practice, qualifying
  and, on sprint weekends, sprint qualifying and the sprint. During a race weekend the page shows
  the last session run, and when the next ones start.
- **Season standings**: both championships round by round, and a page for every driver's season.
- **Replay player**:
  - Track map with every car in its team colour, placed on the drawn racing line.
  - Timing tower: position, interval or gap to the leader, tyre compound, PIT and OUT. Rows
    slide to their new places when the order changes, with a green or red flash for a place
    gained or lost. On desktop the tower runs the full height beside the map and controls,
    ending level with the controls bar, and its rows shrink (36px down to 28px) so a full grid
    fits without scrolling.
  - The tower can show the laps on each car's tyres, or the places gained since the grid, instead of
    the gaps. A car is marked for the fastest lap so far, a penalty to serve or an investigation.
  - The tower is headed by the lap ("LAP 12/58") and a track status chip (Green, Safety Car,
    Virtual Safety Car, Red flag, Chequered flag). The track itself turns yellow for a Safety
    Car or Virtual Safety Car and red for a red flag, and flashes green briefly when the race
    restarts.
  - Weather at the replay's moment: air and track temperature, humidity, and the wind with an
    arrow turned to match the map. While it rains the chip says so and light rain falls over
    the track.
  - Start lights: five red lights come on over the grid and go out at the real start, with
    sound at 1× and 2× (and a mute button): engines, and a crowd that peaks at lights out.
  - Hover or focus a driver in the tower to pick out their car on the map; click to open their
    panel under the map: their tyre stints, and every lap so far with its three sectors,
    coloured like live timing (purple for the fastest so far, green for a personal best), with
    the lap in progress filling in sector by sector. Nothing from later in the race shows, so
    the replay stays spoiler-free.
  - Race feed: race control's messages, overtakes, pit stops, retirements and team radio as they
    happen, the big ones as a card over the map too, while the feed is closed (you can turn the
    cards off). Radio clips play by themselves at 1× and 2×,
    if you leave that on.
  - Key moments: a mark on the scrubber for each, and buttons to jump to the next or the one
    before.
  - Sprints have a replay of their own, and so do qualifying and sprint qualifying: the same
    player, with the tower by best lap time and a line above the elimination zone, the time left
    in Q1, Q2 or Q3, laps that count until race control deletes them, and the breaks between the
    parts skipped.
  - Play/pause, six speeds (1× to 60×), a race clock, and a scrubber with a tick per lap and
    coloured bands for Safety Car, VSC and red-flag periods. Hover or drag it to see the lap and
    time there and, where the replay has already been, who led; drag away from it to go slower.
  - Keyboard shortcuts: Space, ← / →, Shift + ← / →, ↑ / ↓ (the car ahead or behind, with a driver
    selected), `,` / `.`, N / P (next and
    previous key moment), F (race feed), M (mute), Home / End and Esc (close the panel).
- Works at 375px wide. Every control works by keyboard, and reduced motion is respected.

## How it's rendered

Every route uses Cache Components: a static shell is sent straight away, cached data
(`'use cache'` with `cacheLife`) fills it in, and anything that waits on the URL streams in
behind `<Suspense>` with a skeleton the same shape as the content.

| Route                                                                                                              | How it's rendered                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                                                                                | Fully static: the hero, with a short excerpt of the latest race's opening lap, and the current season's calendar are cached data, so the whole page is in the build. It refreshes hourly without a redeploy, and every minute while a race is running or waiting to count as finished. If the replay data is missing, a still latest-race hero takes its place.                                                                             |
| `/races/[year]`                                                                                                    | Every season is prerendered at build (`generateStaticParams`). Each page refreshes once a day.                                                                                                                                                                                                                                                                                                                                              |
| `/races/[year]/[slug]`                                                                                             | The latest race is prerendered at build. Any other race gets the static shell instantly, streams in the podium and classification, and is stored (ISR) after its first visit.                                                                                                                                                                                                                                                               |
| `/races/[year]/[slug]/replay`                                                                                      | Same as the race page. The page holds only the title and the player shell; the timeline comes from the route handler below, and the player starts that download with `preload()`, which is in the server HTML, so it doesn't wait for hydration.                                                                                                                                                                                            |
| `/races/[year]/[slug]/qualifying/replay`, `/sprint-qualifying/replay`                                              | As the race replay, for qualifying and sprint qualifying. The latest of each is prerendered.                                                                                                                                                                                                                                                                                                                                                |
| `/api/replays/[sessionKey]`                                                                                        | A cached route handler (ISR) that serves a race's replay timeline as JSON. Every committed race's timeline (`src/data/races`) is prerendered, so it is served as a static file. The latest race's is built during the build when it isn't committed yet; any other race is built on its first request, then cached for 30 days and refreshed in the background after that. 404 for an unknown race, 409 for one that can't be replayed yet. |
| `/races/latest/replay`                                                                                             | A route handler that answers 307 with the latest race's replay URL. It reads only cached data, so it is prerendered and moves to a new race a few minutes after it counts as finished: 30 minutes after it ends, once OpenF1 has its result (the lookup is rechecked every minute until then).                                                                                                                                              |
| `/races/[year]/[slug]/qualifying`, `/lap-chart`, `/tyres`, `/fastest-laps`, `/compare`, `/championship`, `/sprint` | The race page's tabs. The latest race's are prerendered (bar the sprint); the others are stored after their first visit. Compare's telemetry comes from the route handler below.                                                                                                                                                                                                                                                            |
| `/races/[year]/[slug]/sprint/replay`                                                                               | As the race replay, for the sprint. The latest sprint's page is prerendered.                                                                                                                                                                                                                                                                                                                                                                |
| `/races/[year]/standings`                                                                                          | Every season is prerendered.                                                                                                                                                                                                                                                                                                                                                                                                                |
| `/races/[year]/drivers/[driver]`                                                                                   | The newest season's drivers are prerendered; the others are stored after their first visit.                                                                                                                                                                                                                                                                                                                                                 |
| `/api/telemetry/[sessionKey]/[driver]`                                                                             | A cached route handler that serves the speed, throttle, brake and gear of a driver's quickest race lap, at even distances round the track. Built from OpenF1 on its first request (one or two requests), then cached for good.                                                                                                                                                                                                              |
| `/api/cron/replays`                                                                                                | A daily Vercel Cron job that requests the newest finished races', sprints' and qualifying sessions' timelines one at a time, so visitors rarely wait for a first build. It needs `CRON_SECRET` in the Vercel project.                                                                                                                                                                                                                       |

Why the timeline comes from a route handler, not page props: at about 480 KB it would bloat every
page payload and prefetch. As a separate URL it is cached once for everyone and fetched only by
the player.

A first build can fail when OpenF1 is busy. The route then returns an error that is never stored
(a 500, or a 503 when the route is rendered on demand), and the player retries it 3 times over
about 2 minutes before showing **Try again**. A 404 or 409 is never retried.

## The replay data pipeline

OpenF1 gives raw car positions at about 3.7 Hz with noisy timestamps, about 2.5 MB per car per
race. The server turns that into one small timeline per race (`src/lib/data/assembleTimeline.ts`,
pure helpers in `src/lib/replay` and `src/lib/track`):

1. **Fetch.** Laps, positions, intervals, stints, pit stops, race control, results, weather,
   team radio and overtakes,
   then location for the race window only, 5 drivers per request. About 16 OpenF1 requests per
   race.
2. **Project.** The track outline comes from the quickest lap with good data, resampled every
   5 m. Each car's position samples are projected onto it and unwrapped into distance covered
   in the race. The search window around the last position stops cars jumping across hairpins
   or crossovers like Suzuka's.
3. **Anchor.** At the start of each lap the distance is pinned to exactly (lap − 1) × track
   length, so cars line up with the official lap timing.
4. **1 Hz.** The distance is smoothed, kept from ever going backwards, and resampled to one
   value a second.
5. **Encode.** Plain JSON with whole numbers: distances delta-encoded in metres, times in tenths
   of a second, and OpenF1's gap to the leader and interval to the car ahead every 4 s, in
   tenths and delta-encoded too. A version field lets the player reject an old shape.

Sizes from real races: 2026 Qatar is 476 KB of JSON and about 136 KB gzipped. Only timelines
that pass a completeness check are cached.

Qualifying and sprint qualifying go through the same steps in `src/lib/data/assembleQualifying.ts`
(helpers in `src/lib/qualifying`), with three differences: race control's messages say when each
part ran, a car's distance comes from its positions alone (a lap out of the garage has the wait in
it), and the breaks are cut out of every time. From a part's last lap on, its times are the
official ones.

In the browser, a car's position at any moment comes from monotone cubic interpolation of the 1
Hz series (smooth, never runs backwards), placed on the 5 m outline. So cars stay on the drawn
line through corners, even though the timeline holds one sample a second.

## The player's state

Each kind of state lives where it changes at its own rate:

- **TanStack Query** loads the timeline (`useReplayTimeline`). It decodes it once into typed
  arrays, keeps it for 10 minutes after you leave the page, and owns the retry policy above.
  Pointing at, touching or focusing a **Watch replay** link prefetches it, so the player
  usually opens with the timeline already in the cache. The prefetch makes the same `preload()`
  as the replay page first, so the browser downloads the timeline only once.
- **A Motion value** holds replay time. One `requestAnimationFrame` loop (`useReplayClock`)
  moves it on by frame time × speed. Car markers, the scrubber's playhead and the race clock
  are transforms of it, so playback re-renders nothing in React per frame.
- **Zustand** holds everything the controls change: playing, speed, gap mode, the highlighted
  and pinned driver, and the tower view. The store is created per page (keyed by race), never
  at module level. The frame loop hands it a new tower view 4 times a second, and the store only
  updates when something visible changed.

Next.js keeps a visited page alive but hidden (React `<Activity>`). Leaving a replay resets its
store and stops the clock, so coming back opens it paused on the grid. The keyboard shortcuts
only listen while the page is shown.

## Committed races

A finished race's data can't change, so the replays and results of the **last three finished
seasons** are committed under `src/data/races`: the timeline as brotli JSON
(`<session key>.v<version>.br`) and the classification, qualifying, lap history, fastest laps and championship as
JSON. Their sprints' replays and classifications and
the replays of their qualifying and sprint qualifying are there too, and every finished season's
standings are in `src/data/standings`.
The app reads those files first (`src/lib/data/committedRaces.ts`), so nobody waits for a first
build and a deploy starts with every one of those replays ready. OpenF1 is only asked about
other races: older seasons, and a season still running.

`npm run data:races` writes the files that are missing, about 45 s a race or sprint at OpenF1's limits, and
deletes those of any other race or an older `REPLAY_VERSION`. It writes the season standings too. When a season ends, the **Commit
finished seasons** workflow runs it, and its pull request adds that season and drops the oldest.
After raising `REPLAY_VERSION`, run it by hand: the app builds from OpenF1 until then.

## OpenF1 call budget

OpenF1's free tier allows 3 requests a second and 30 a minute. All calls go through one client
(`src/lib/openf1`) that starts at most 3 in any second (together, when they're ready) and 30 in
any minute, with at most 8 open at once, and retries 429s and server errors with backoff. Raw
responses are never cached, only the processed results.

- **Build:** none while the latest race and every season are committed. Otherwise about 4 requests
  per uncommitted season for the calendars, about 16 to build the latest race's replay and 2 for
  its result, and for an uncommitted season about 5 more for its standings: just over 30, so a clean build waits for the next minute and takes a little over one.
  `staticPageGenerationTimeout` in `next.config.ts` allows for that wait.
  `experimental.cpus: 1` keeps the build to one worker, and the throttle is shared across the
  server bundles in it, so there is one budget.
- **At runtime:** none for a committed race, but for the Compare tab's telemetry (one or two
  for a lap's first view). About 16 requests for any other race replayed for the
  first time, which takes about 14–23 seconds on its own (longer when several first builds share
  the budget). After that the replay is served from cache. The current season's data refreshes at
  most hourly and past
  seasons' daily, and only when someone visits.

## Getting started

Needs Node.js 24 (see `.nvmrc`). No API keys or environment variables.

```bash
npm install
npm run dev        # http://localhost:3000
```

## Scripts

| Script                  | What it does                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------- |
| `npm run dev`           | Development server on port 3000                                                                           |
| `npm run build`         | Production build (also checks prerendering and caching)                                                   |
| `npm run start`         | Serves the production build                                                                               |
| `npm test`              | Vitest in watch mode (`npx vitest run` for one run)                                                       |
| `npm run typecheck`     | Generates route types, then `tsc --noEmit`                                                                |
| `npm run lint`          | ESLint                                                                                                    |
| `npm run format:check`  | Prettier                                                                                                  |
| `npm run shots`         | Screenshots for visual QA (`scripts/qa/shots.mts`)                                                        |
| `npm run data:races`    | Writes finished races' replays and results, and season standings (`src/data/races`, `src/data/standings`) |
| `npm run data:circuits` | Rebuilds the calendar's circuit outlines (`src/data/circuits.json`)                                       |

## Credits

The crowd at the race start (`src/lib/audio/crowd.mp3`) is a rugby match at the Dinamo stadium in
Tbilisi, recorded by Roman Kurochkin ([archive.org](https://archive.org/details/aporee_56023_64048),
public domain), as cut for [osadavc/vegas-gp-2026-replay](https://github.com/osadavc/vegas-gp-2026-replay).

## Disclaimer

This is an unofficial fan project and is not associated in any way with the Formula 1 companies.
F1, FORMULA ONE, FORMULA 1, FIA FORMULA ONE WORLD CHAMPIONSHIP, GRAND PRIX and related marks are
trade marks of Formula One Licensing B.V.
