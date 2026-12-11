# Weather, rain, the driver panel and the tower header

Status: Approved
Branch: `feature/weather-driver-panel`

**Split into two PRs (user's decision, 2026-12-08).** This PR ships stages 1–5 plus the tower
changes made during the build (position boxes, rows as bars, the lap on one line). Stages 6–8
(rain, the driver panel shell, stints and laps) move to a follow-up PR; the v4 timeline already
carries their data. In scope here: AC1–AC12, AC14, AC17, AC30–AC33, and the chip half of AC13
and AC16 (the chip says "Rain" at a wet moment, including with reduced motion; no rain is drawn
yet). Deferred: the rain half of AC13 and AC16, AC15, and AC18–AC29.

## Why

A replay shows where every car is, but not the conditions it's raced in or how one driver's race
is going. This adds the weather at the replay's moment (with rain falling over the map while it
rains) and a panel for any driver in the tower: their tyre stints, every lap they've completed so
far, and the lap they're on, sector by sector, coloured like live timing. All of it stays
spoiler-free: nothing from after the replay's current moment shows.

It also builds the replay's top-bar redesign agreed on 2026-12-03 and never built. The lap
counter, race clock, status chip and title are cramped at narrower widths (the title wraps onto
three lines at 1024px), and even on big screens the lap counter is small and looks off next to
the timing tower. The lap and the track status move to a header on the timing tower, the race
clock into the controls bar, and the page header becomes one line.

The weather and the panel both add to the replay timeline, so they ship together and the payload
version goes up only once (3 → 4). Each deploy rebuilds cached timelines anyway: the build ID is
part of every `'use cache'` key.

## Scope

In:

- OpenF1 `weather` added to the timeline build (13 → 14 requests per race).
- Timeline v4: weather readings, each car's sector times and lap times, tyre age when a stint
  began, and the map's north direction.
- **Top-bar redesign**: a tower header with a big "LAP 12/63" and the track status chip; the race
  clock in the controls bar; a one-line page header; a slimmer Interval / Leader toggle; the
  keyboard shortcuts moved to the top bar (see New question A); a phone equivalent.
- A weather chip over the top-left corner of the map on desktop (in the status bar above the map
  on phones): air and track temperature, humidity, wind speed in m/s with an arrow turned to
  match the map, and "Rain" while it rains.
- A light rain effect over the map panel while the latest reading says it's raining. Frozen while
  paused. None with reduced motion.
- A driver panel under the map that opens when a tower row is clicked: a header, a stint strip,
  and a lap table (lap, S1, S2, S3, lap time) with a live row for the lap in progress, purple
  (fastest so far) and green (personal best so far), and PIT tags. Built so a Telemetry view can
  be added later.
- The tower row's click opens the panel as well as pinning the car (one state); Escape, the same
  row, or Close closes it.

Out (not this time):

- The Telemetry tab (speed, throttle, brake from on-demand `car_data`): a later PR. This PR only
  leaves room for it (see "Room for Telemetry").
- Speed-trap speeds in the payload or the UI. The lap schema keeps them.
- Smoothing the rain readings (shown as reported).
- Fahrenheit, km/h, a units switch, pressure, or a weather graph over the race.
- Resizing the panel by dragging.

## How it works

Route: `/races/[year]/[slug]/replay` (e.g. `/races/2024/sao-paulo/replay`, session 9636).

### Layout after the redesign

Desktop (`lg` up), two grid rows instead of three:

```
┌───────────────────────────────────────────────┬──────────────────────┐
│ ← Abu Dhabi Grand Prix  REPLAY · Round 24 · 7 Dec 2025  [Shortcuts] │ LAP 12/63  [ GREEN ] │
├───────────────────────────────────────────────┤ [Interval | Leader]  │
│ [weather chip]                                │  1  ● Verstappen  …  │
│                     map                       │  2  ● Norris      …  │
├───────────────────────────────────────────────┤  …                   │
│ driver panel (only while open)                │                      │
├───────────────────────────────────────────────┤                      │
│ ▶  [1× 2× 5× …]  ━━━━━━━━━━━━━━━━━━━  0:41:07 │ 22 ●  …              │
└───────────────────────────────────────────────┴──────────────────────┘
```

- Row 1, left: the page header on one line, with the keyboard shortcuts button at its right end.
  The tower spans both rows.
- Row 2, left: the map panel (grows to fill), the driver panel while open, then the controls.
- The tower's bottom stays level with the controls' bottom edge, as today.
- Phones and up to `lg`: one column. Back link; the race status bar (lap, status chip, weather
  chip); the map; the driver panel while open; the controls (sticky, as today); the keyboard
  shortcuts disclosure; the tower.

### Page header (`ReplayHeader`)

- One line from `sm` up: the back link "← Abu Dhabi Grand Prix" (`text-sm text-muted`), then the
  `h1` "Replay" in `font-display text-xl` bold italic uppercase, then "Round 24 · 7 Dec 2025" in
  `text-sm text-muted`, all on a shared baseline. The race name stays in the `h1` as sr-only
  text, as today. With the status gone from this row it fits on one line at 640px and up; it may
  wrap rather than truncate if it ever doesn't.
- Phones: the back link only, the `h1` sr-only, as today.
- Desktop: the keyboard shortcuts move to the right end of this row (New question A): a
  "Keyboard shortcuts" button (`aria-expanded`) whose list opens below it, over the map
  (absolutely placed, `z-20`, `panel` styling on solid `bg-row`). It closes on a second click, a
  click outside, or Escape. Escape closes the shortcuts before it closes the driver panel. Below
  `lg` the existing `<details>` stays where it is today (after the controls).
- `ReplaySkeleton`'s header skeleton becomes one line to match.

### Tower header (`RaceStatus`, replacing `ReplayStatus`)

- Desktop: the top of the tower panel, above the gap toggle.
  - Left, on one line: a small `eyebrow` "LAP" on the baseline of the figures (not stacked over
    them; changed 2026-12-08): the leader's lap in `font-display text-4xl` bold italic (`tabular-nums`, not `num`, which would switch to the mono font; not held at two
    digits, so "/63" follows it and the figure grows a digit at lap 10), then "/63" in
    `text-lg text-muted`. Screen readers hear "Lap 12 of 63".
  - Right: the `TrackStatusChip` (28px, its `sm:w-40` width), vertically centred.
  - 40px tall in all (the 36px figure line), not 56px. The weather chip isn't here: it is over the map (see "Weather chip"), which
    leaves the tower's height to its rows.
- Phones and up to `lg` (the tower isn't beside the map, and the map is small, so the chip stays
  out of it): the same pieces in a bar above the map, plus the weather chip.
  Row 1: lap (`text-2xl` figures, the same one-line "LAP 12/63") left, status chip right. Row 2: the weather chip, left-aligned,
  wrapping if it must (it fits at 375px). About 64px in all; today's status row is 28px, so the
  page is about 36px taller above the map on phones.
- One component, `RaceStatus`, takes `variant: 'tower' | 'bar'`. `ReplayLayout` renders it in
  both places, `hidden lg:flex` in the tower and `lg:hidden` above the map, so only one is in the
  accessibility tree at a time (`display: none`). The status chip stays `role="status"`.
- `LapCounter` gains a `size: 'sm' | 'lg'` prop. `sm` is today's look and stays the default, so
  the landing hero's `PreviewStage` (which uses `LapCounter` and `RaceClock`) looks and works as
  it does now.
- `StatusSkeleton` is replaced by a `RaceStatusSkeleton` with both variants, the same sizes as
  the loaded header, so nothing shifts. The bar variant keeps the weather chip's row; a race with
  no weather data collapses that row once when it loads (rare: OpenF1 has weather for every race
  since 2023). The desktop chip is an overlay, so it has no skeleton.

### Interval / Leader toggle

- `SegmentedControl` gains `size: 'md' | 'sm'` (`md` is today's 46px). `sm`: 32px tall (`p-0.5`,
  26px segments plus the 1px borders; 24px segments would give 30px), `text-xs` labels, the same
  sliding pill. Each segment is at least 24px tall and wide (WCAG 2.2 target size). The tower uses `sm`; the speed control keeps `md`. `TowerSkeleton` matches.

### Tower height budget (desktop)

Rows still share the tower's free height between 28px and 36px each (`lg:min-h-7 lg:max-h-9`),
scrolling only if even 28px rows don't fit. The tower now spans the whole grid height
(`100dvh − 4rem − 1px − 40px`), because the shortcuts row is gone:

| Viewport  | Tower | Padding | Header | Gaps | Toggle | 22 rows at 28px + gaps | Fits? |
| --------- | ----- | ------- | ------ | ---- | ------ | ---------------------- | ----- |
| 1920×911  | 806   | 24      | 40     | 16   | 32     | 658                    | yes, 36 spare |
| 1440×900  | 795   | 24      | 40     | 16   | 32     | 658                    | yes, 25 spare |
| 1024×768  | 663   | 24      | 40     | 16   | 32     | 658                    | no: scrolls, as it does today |

Without moving the shortcuts the tower would be 762px at 1920×911 and 22 cars would not fit (see
New question A). The builder measures `clientHeight` against `scrollHeight` at each size.

### Race clock in the controls bar

- `ControlsLayout`: at `@3xl` (one row), the clock sits at the row's end after the scrubber,
  right-aligned in a box sized for the longer form ("Lights out in 0:08", about `17ch`), so the
  scrubber doesn't change length when it becomes "0:41:07". Below `@3xl` it stays under the
  scrubber as today, now at every viewport (the `lg:hidden` goes). `ControlsSkeleton` matches.

### Weather chip

- Desktop (`lg` up): over the map panel's top-left corner (`top-3 left-3`, `sm:top-5 sm:left-5`,
  as the start lights' top), inside the map panel, on `bg-black/70` with a backdrop blur so it
  reads over the track and the rain. It sits above the rain and below the start-light gantry,
  which only crosses it for a few seconds around lights out where the map is narrow (1024px).
  It doesn't take pointer events. Below `lg`: the bar's second row. 24px tall, `rounded-full border border-line-strong px-2.5`, `text-xs`; labels uppercase
  in `text-faint`, figures `num` in `text-text`:
  - While it's raining: a droplet icon and **Rain** in `--color-tyre-wet` (the wet-tyre blue).
    Hidden while dry; nothing replaces it.
  - **Air** `22°` · **Trk** `27°` (whole degrees Celsius, rounded).
  - **Hum** `86%`.
  - **Wind** then an arrow then `1.4` `m/s` (one decimal).
- Fits the map's top-left at every desktop width, and 343px (the bar's width at 375px) with Rain
  showing; the builder checks the widest case ("RAIN AIR 35° TRK 55° HUM 100% WIND ↗ 12.4 m/s").
  Labels are `text-[10px]`, the figures `text-xs`.
- The arrow points the way the wind blows (downwind), turned to the map as drawn: a northerly
  wind on a map drawn with north at the top points down. Every circuit's map is turned to its
  broadcast orientation (`MAP_ROTATION` in `src/lib/track/orientation.ts`), so the arrow turns by
  the same amount.
- Figures keep fixed widths (`min-w-[Nch]`, tabular numbers: 3ch for the temperatures, 4ch for
  humidity and wind), so `9°` → `10°` or `9.9` → `12.4` moves nothing. Rain appearing widens the
  chip, to the right.
- Screen readers: a `<p>`, not live (it changes every replay minute, every second at 60×), with
  one sr-only sentence: "Weather: raining, air 22°C, track 27°C, humidity 86%, wind 1.4 metres per
  second from the south-west." ("raining, " only while wet; 8-point compass words for where the
  wind comes from.) The visible labels and arrow are `aria-hidden`.
- No reading at or before the moment, or no weather for the race: not rendered.
- It reads the store's moment like `TrackStatusChip`: a new `tower.weather` index picks the
  reading, so it re-renders only when the reading changes.

### Rain over the map

- While the latest reading at the replay's moment has `rainfall: 1`, light rain falls over the
  map panel: thin, slightly slanted white streaks at low opacity in two layers (nearer, faster,
  brighter; farther, slower, fainter), over the track and cars but under the start lights, the
  Play overlay, the mute button and the approximate-positions note.
- Decorative: `aria-hidden`, `pointer-events-none`. The chip says it's raining.
- On or off only (OpenF1's rainfall is 0 or 1). Readings are shown as reported, so a single dry
  minute mid-shower (São Paulo 2024 at 16:54 UTC) stops the rain and the chip's Rain for that
  minute.
- Paused (or scrubbing): the streaks freeze where they are; Play starts them again.
- New `RainOverlay` in `src/components/replay/RainOverlay/`, rendered by `ReplayMap` after
  `TrackMap` and before `ApproximateNote`.

### Driver panel

Opening and closing:

- Clicking (or Enter / Space on) a tower row opens the panel for that driver and pins the car,
  as clicking pins it today (`togglePin` in `src/state/replay/replayStore.ts`). Open is the same
  as pinned: one state.
- The same row again, the panel's **Close** button, or Escape (`useEscapeKey(unpin)` in
  `TimingTower`) closes it and unpins. Another row switches the panel to that driver.
- The row button changes from `aria-pressed` to `aria-expanded` plus `aria-controls` (the panel's
  id).
- Keyboard: opening from the keyboard (a click with `event.detail === 0`) moves focus to the
  panel's Close button. Closing while focus is in the panel returns focus to that driver's tower
  row. A mouse click leaves focus where it is, so you can click down the tower.
- `ShortcutsDisclosure`: **Esc** "Unpin a car" becomes "Close the driver panel".
- Leaving the page resets the store (`useResetReplayOnHide`), which closes the panel.

Where it sits:

- Desktop: between the map panel and the controls, full width of the left column, in the flow.
  Height `clamp(200px, 32dvh, 300px)`: 246px at 768px tall, 288px at 900px, 300px at 1080px and
  above. The map panel shrinks to the space left (its SVG already scales to its box), so the cars
  stay visible. Approximate map heights with the panel open: 240px at 1024×768, 330px at
  1440×900, 340px at 1920×911 (the map is wide there). The tower is untouched and stays
  clickable.
- Phones and up to `lg`: the same order, between the map and the sticky controls, 280px tall
  (see New question B about the tower being further down the page). On opening, the page scrolls
  so the panel's top sits just under the site header (instant with reduced motion).
- `ReplayLayout` gets a `panel` slot in the left column between the map panel and the controls
  wrapper. It must not sit inside the map panel: that has `overflow-hidden` and the `panel`
  utility's `backdrop-filter`.
- Inside, the panel is laid out as a row from `@xl` container width (header and stints on the
  left, 260px; the lap table filling the rest and scrolling inside) and as a column below that
  (header, stints, then the scrolling table). Desktop uses the row at every `lg` width; phones use
  the column. The panel itself never scrolls as a whole; only the table body does.

Content (a `<section>` labelled by its heading, `panel` styling, `rounded-xl`):

1. **Header**: the team colour bar (`TeamBar`), the driver's full name as the heading (`h2`,
   wraps, never truncated), the code and team in `text-muted`, then the car's tower position
   ("P3", or the PIT / OUT / DSQ tag the tower shows) and the current tyre (`TyreBadge` plus its
   age, "12 laps" or "New", via `formatTyreAge`). Close (×, `aria-label="Close"`) top right, 44px
   tap area.
2. **Stints**: a strip standing for laps 1 to the race's total. Each stint is a segment from its
   first to its last lap so far, filled in its compound colour (`--color-tyre-*`) with the letter
   inside when at least 20px wide; laps not raced yet are an empty track (`bg-line`). Under it, a
   list: `TyreBadge`, "Laps 1–32", and the tyre's age when fitted, "New" or "Used, 3 laps". The
   stint in use reads "Lap 33 on" (OpenF1's end lap would give away the next stop). The strip is
   `aria-hidden`; the list carries the meaning.
3. **Laps**: a `<table>` (caption "Laps", sr-only), columns **Lap**, **S1**, **S2**, **S3**,
   **Time**, newest first, header row sticky in the scrolling body. Times via `formatSector` and
   `formatLapTime` (`src/lib/season/resultTime.ts`); "–" where OpenF1 has none.
   - **Live row** (top): the lap the driver is on, while they're running. Its lap number has a
     small static `--color-signal` dot (signal red means live; sr-only "in progress"). S1 shows
     once the replay passes the lap's start plus S1; S2 once it passes start + S1 + S2; S3 and
     Time stay empty (a faint "·") until the line, when the row becomes a completed lap in place
     and a new live row appears above it. A sector whose end can't be worked out (an earlier
     sector missing) shows when the lap completes. No live row before lights out, after the
     driver finishes, or once the tower shows them OUT or DSQ.
   - **Completed rows**: every lap whose end the replay has passed.
   - **Purple and green** (chosen for sectors): every sector, the moment it shows (live or
     completed), is compared with all sectors of its number shown so far across every driver.
     Purple (`text-fastest`, sr-only " Fastest") when it is the quickest so far; else green (new
     `--color-personal-best`, sr-only " Personal best") when it is the driver's quickest so far;
     else plain `text-muted`. Lap times work the same, over completed laps. So a live S1 can go
     purple straight away, as on live timing, and older marks fade to green or plain as soon as
     someone beats them. Ties: every sector or lap that set the time.
   - **PIT**: a small tag after the lap number on any lap during which the car entered the pit
     lane (from the timeline's existing `pits`), including the live row.
   - No laps and no live row (the grid, a DNS): "No laps yet."
   - At 375px the five columns fit with no horizontal scroll: Lap 3rem (number, dot and PIT tag
     wrap under the number if needed), sectors and time in `text-sm` tabular numbers. The scroll
     container is focusable (`tabIndex={0}`, labelled "Laps") for keyboard scrolling.

Sector cells reuse `SectorTime` (`src/components/race/SectorTime/`): its `isFastest` boolean
becomes `mark: 'fastest' | 'personal' | null`, and `FastestLapsRow` passes `'fastest'` or `null`.
The Time cell uses the same mark styling through a shared helper beside it, not a copy.

No spoilers (decided):

- A sector shows only once the replay passes its end (lap start + the sectors so far); a lap's
  time only once the replay passes its end (the driver's next lap start, or for their last lap its
  start plus its time). A lap with no time and no next lap (the lap a car retired on) never
  completes.
- Stints show up to the driver's current lap, the current one open-ended.
- Purple and green come only from sectors and laps shown so far, across all drivers.
- Everything follows the replay while playing, seeking, scrubbing and restarting.

Room for Telemetry:

- `DriverPanel` is the shell (header, Close, an optional view switch, the body); `DriverLapsView`
  is the body. A `DRIVER_PANEL_VIEWS` list in the panel's `constants.ts` holds
  `{ value: 'laps', label: 'Laps' }` today. With one view no switch renders; with two, a
  `SegmentedControl size="sm"` appears in the header. The view goes into the replay store only
  when the second view arrives.

## Motion

Springs go in `src/constants/motion.ts`; CSS keyframes in `src/styles/motion.css`.

- **Panel open / close**: the map panel's height changes at once (a `layout` animation would
  scale and distort the map's SVG, and stroke / size animation is off-limits). The panel fades in
  (opacity 0 → 1, 0.2 s ease-out) while its content rises from `y: 8px` (spring `bounce: 0.15,
  visualDuration: 0.3`, `DRIVER_PANEL_SPRING`). Close: no exit animation; the panel and its space
  go together, so the map grows back in one step. Interrupted: the next state wins.
- **Switching driver while open**: the content cross-fades (keyed by driver, opacity 0.15 s
  ease-out out and in); the panel itself stays.
- **New live row**: enters at the top from `y: -6px, opacity: 0`, spring `bounce: 0.2,
  visualDuration: 0.3`; the rows below slide down (`layout="position"`, `TOWER_REORDER_SPRING`).
  The row that just completed stays in place (same key: the lap number). A sector appearing in the
  live row fades in (opacity, 0.15 s ease-out). On a long seek (`jumped`) everything appears
  without animation, as the tower does.
- **Purple / green changes**: colour transition 150 ms ease-out (CSS `transition-colors`).
- **Stint strip**: the current stint's segment grows with each lap: `scaleX` with
  `transform-origin: left`, spring `bounce: 0, visualDuration: 0.35`; a new stint grows from
  `scaleX: 0`. None on a long seek.
- **Tower header**: the lap figure changes in place, unanimated (it ticks once a lap; a roll
  would distract). The status chip keeps its fade.
- **Weather chip**: Rain fades in and out (opacity 0.2 s ease-out). Figures change in place. The
  wind arrow rotates to a new direction with a spring (`bounce: 0.2, visualDuration: 0.4`) the
  short way round (target unwrapped against the current angle: 350° → 10° turns 20°).
- **Shortcuts list (desktop)**: fades in (0.15 s ease-out) and drops from `y: -4px`; closes
  instantly.
- **Rain**: two tiled streak layers (inline SVG pattern as a background image), each twice the
  panel's height, move `translateY(-50%)` → `0` on a loop with `@keyframes rain-fall`, `linear`
  (a constant fall), 0.7 s near and 1.1 s far, streaks slanted 12°, `will-change: transform`.
  Fades in over 0.6 s, out over 0.8 s, ease-out (Motion opacity). Paused or scrubbing:
  `animation-play-state: paused`.
- **Reduced motion**: `MotionConfig reducedMotion="user"` makes the springs (panel content, rows,
  stint segments, wind arrow, shortcuts list) instant, keeping opacity fades. `RainOverlay` checks
  `useReducedMotion()` (CSS keyframes aren't covered) and renders nothing; its keyframes also sit
  behind `@media (prefers-reduced-motion: no-preference)`.

## Data and rendering

### OpenF1

- **New: `weather?session_key=<key>`**, one request, about 35 KB, one reading a minute from about
  an hour before the start (São Paulo 2024: 201 readings, 117 wet; Abu Dhabi 2025: 154, none wet;
  Qatar 2026: 144, none wet; no nulls). Fields used: `date`, `air_temperature` (°C, one decimal),
  `track_temperature`, `humidity` (%), `wind_speed` (m/s, one decimal), `wind_direction` (degrees
  the wind comes from, clockwise from north), `rainfall` (0 or 1). `pressure` is dropped.
  `weatherSchema` in `src/lib/openf1/schemas.ts` → `{ time, airTemperature, trackTemperature,
  humidity, windSpeed, windDirection, raining: boolean }`; `getWeather({ sessionKey })` in
  `getters.ts`; type `Weather` exported from the barrel and re-exported for the builder from
  `src/lib/replay/inputs.ts`; fixture `src/lib/openf1/fixtures/weather.json` (São Paulo rows,
  wet and dry).
- **`laps`** (already fetched): the schema already keeps sectors, `lap_duration` and
  `is_pit_out_lap`. It adds `i1_speed`, `i2_speed`, `st_speed` (km/h, nullable) as
  `speeds: { i1, i2, trap }`. Not used by the timeline.
- **`stints`** (already fetched): the schema already keeps `tyreAgeAtStart`; the timeline now
  carries it.
- Of "sectors, speed-trap speeds and tyre age" in the brief, only the speed traps were dropped.

Map north: OpenF1's `x` / `y` run east / north. Checked on Las Vegas 2025 (session 9858, one lap
of car 1): Koval Lane, driven north, +92°; Harmon Avenue, driven east, +1°; the Strip, driven
south, −90°; Sands Avenue, driven west, 180°. `buildOutline` (`src/lib/track/outline.ts`) turns
those axes by the circuit's rotation and flips `y`, so north on the drawn map is
`atan2(-frame.cos, frame.sin)` in SVG degrees. It goes into `TrackShape` as `north` (degrees, SVG
axes, 0 = right, 90 = down, like `startAngle`). The arrow's angle is
`north + windDirection + 180`.

### Timeline v4 (`src/lib/replay/types.ts`)

`REPLAY_VERSION = 4` ("4: `weather`, `sectors`, `lapTimes`, stint tyre age, `track.north`").

- `weather: [time, air, track, humidity, windSpeed, windDirection, rain][]`: from the last
  reading before `t0` (time clamped to 0) to the end of the window, oldest first. `time` in tenths
  from `t0`; `air`, `track`, `windSpeed` ×10, whole; `humidity` whole %; `windDirection` whole
  degrees; `rain` 0 or 1. Empty when OpenF1 has none.
- `sectors: Record<driver, (number | null)[]>`: S1, S2, S3 of lap 1, then lap 2, …, flat, whole
  milliseconds, laps 1 to the race's lap count (the slow lap after the flag left out, as
  `lapStarts` does).
- `lapTimes: Record<driver, [lap, ms | null][]>`: only laps whose time isn't the sum of their
  three sectors (a sector missing, the lap untimed, or a millisecond of rounding). (1,113 of São
  Paulo's 1,137 laps and 1,154 of Abu Dhabi's 1,156 are the sum.)
- `stints: [driver, first lap, last lap, compound, tyre age at start | null][]`.
- `track.north`: as above.

Sector end times aren't sent: the browser works them out from the lap starts already in `laps`
plus the sectors, so the live row costs no payload.

Sizes, gzipped as the route serves them (v3 measured from production on 2026-12-08; additions
measured from OpenF1 data encoded as above):

| Race (session)        | v3 today | Weather | Sectors + lap times |
| --------------------- | -------- | ------- | ------------------- |
| São Paulo 2024 (9636) | 146.3 KB | ~1.5 KB | 8.8 KB              |
| Abu Dhabi 2025 (9839) | 147.6 KB | ~1.2 KB | 8.2 KB              |
| Qatar 2026 (11428)    | 145.1 KB | ~1.2 KB | (measure)           |

About +10 KB gzipped (+7%). A separate laps route fetched on first open was considered and
rejected: purple needs every driver's laps, so it's the same ~9 KB per race plus an OpenF1
request and a wait at the first click.

`openingLapExcerpt` (`src/lib/replay/excerpt.ts`) spreads the timeline, so it must set
`weather: []`, `sectors: {}`, `lapTimes: {}`: the landing preview shows none of them.

### Decoding and the moment (`src/lib/replay`)

- `decodeTimeline` adds:
  - `weather: WeatherReading[]` (`{ time, air, track, humidity, windSpeed, windDirection,
    raining }`, seconds and real units).
  - `driverLaps: Record<driver, DecodedLap[]>`: `{ lap, start, sectors: [s|null ×3],
    sectorEnds: [s|null ×3], time: s|null, pitted: boolean }`. `sectorEnds[0] = start + S1`,
    `[1] = start + S1 + S2` (null if either is missing), `[2]` = the lap's end: the next lap's
    start, else start + time, else null. `pitted`: a pit-lane span (`pits`) starts during the lap.
  - `sectorEvents`: every known sector end of every lap, sorted by time (ties by driver, then
    sector), each `{ time, driver, lap, sector }`; sector 3's event is the lap's completion.
    Running bests over that order: `bestSector[k][i]` (quickest sector `k` among the first
    `i + 1` events) and `bestLap[i]` (quickest lap time among the completions so far).
  - `stints[]` entries gain `tyreAgeAtStart`.
- `TowerView` (from `towerAt`) gains `sectorsShown` (how many `sectorEvents` are at or before the
  moment, by binary search) and `weather` (index of the latest reading at or before the moment,
  −1 if none). `shareTower` compares both. So the store, and anything selecting them, changes
  only when some driver completes a sector or a lap or the reading changes, never per frame, and
  at most 4 times a second while playing (the existing `syncTower` rate). Seeks go through
  `jumpTo`, which computes the same view.
- New pure helpers, each tested:
  - `src/lib/replay/weather.ts`: `weatherAt(timeline, time)`, `windArrowAngle({ north,
    windDirection })`, `compassPoint(degrees)` ("south-west"); `formatTemperature`, `formatWind`
    in `format.ts`.
  - `src/lib/replay/driverLaps.ts`: `driverLapsAt(timeline, { driver, shown })` → `{ live, laps,
    stints }`. `live`: the lap in progress with the sectors among the first `shown` events, or
    null (not started, finished, retired, disqualified). `laps`: completed laps among them, newest
    first. Each sector and lap time carries `mark: 'fastest' | 'personal' | null` from the running
    bests at `shown`. `stints`: `{ compound, firstLap, lastLap: number | null, tyreAgeAtStart }`
    up to the current lap, `lastLap` null for the one in use. Pure in `shown`, so the panel needs
    no clock. Whether the car is out comes from the tower row's `status`, passed in.

### Rendering

- No route, cache or `<Suspense>` changes. `/races/[year]/[slug]/replay` keeps its static shell
  (the title and `ReplaySkeleton`, whose layout changes to match the redesign); the timeline
  still comes from `/api/replays/[sessionKey]`, cached with `cacheLife('max')` and
  `cacheTag('replay-<key>')` by `getReplayTimeline` (`src/lib/data/replay.ts`).
  `generateStaticParams` unchanged.
- `assembleTimeline` adds `getWeather({ sessionKey })` to its first `Promise.all` (14 requests;
  update its comment, the route handler's `maxDuration` comment and the README's "About 13 OpenF1
  requests"). A failed weather request fails the build like any other; no rows means an empty
  `weather`.
- `ReplayHeader` stays a Server Component. New or changed client components (all under the
  replay's existing client tree): `RaceStatus`, `LapCounter`, `WeatherChip`, `WindArrow`,
  `RainOverlay`, `KeyboardShortcuts` (desktop popover), `DriverPanel`, `DriverPanelHeader`,
  `DriverLapsView`, `StintStrip`, `LapTable`, `LapTableRow`. `ReplayLayout`, `ControlsLayout` and
  the skeletons stay plain components.
- A v3 payload a browser kept gets the player's existing "out of date" message (`version` error
  in `src/lib/replay/query.ts`).

## Stages

1. **Weather from OpenF1** (server): `weatherSchema`, `getWeather`, `Weather`, lap schema speed
   fields, fixture, schema and getter tests. `src/lib/openf1/schemas.ts`, `getters.ts`,
   `index.ts`, `fixtures/weather.json`, tests, `src/lib/replay/inputs.ts`.
2. **Timeline v4** (server): types, `buildReplayTimeline` encoding, `track.north` in
   `buildOutline`, `assembleTimeline` fetching weather, excerpt emptying the new fields, version
   bump, README. Measure the three races' gzipped payloads for the PR. `src/lib/replay/types.ts`,
   `build.ts`, `excerpt.ts`, `src/lib/track/outline.ts`, `types.ts`,
   `src/lib/data/assembleTimeline.ts`, the replay route's comment, fixtures
   (`src/test/fixtures/replayRace.ts`, `replayTimeline.ts`) and tests (`build`, `excerpt`,
   `outline`, `route`, `query`).
3. **Decoding and the moment** (server: pure data helpers the browser runs): `decodeTimeline`
   additions, `TowerView.sectorsShown` and `.weather`, `shareTower`, `weather.ts`,
   `driverLaps.ts`, format helpers, tests (`decode`, `tower`, `replayStore`, `weather`,
   `driverLaps`), including the spoiler tests: no sector or lap after the moment; purple and green
   from what's shown only; the live row's sectors appearing at their ends.
4. **Top-bar redesign** (app): one-line `ReplayHeader`; `RaceStatus` (tower and bar variants)
   replacing `ReplayStatus`; `LapCounter` `size`; `RaceClock` into `ControlsLayout` at every
   width; `SegmentedControl` `size="sm"` for the tower; `KeyboardShortcuts` in the top bar on
   desktop; `ReplayLayout` two-row grid with the tower spanning it;
   `ReplaySkeleton`, `RaceStatusSkeleton`, `TowerSkeleton`, `ControlsSkeleton` to match;
   `PreviewStage` checked unchanged. Measure the tower at 1920×911, 1440×900 and 1024×768.
   Tests: `ReplayHeader`, `TimingTower`, `ReplayStage`, `PreviewTower` / `ReplayPreview`.
5. **Weather chip** (app): `WeatherChip`, `WindArrow`, droplet icon in `src/components/ui/`; over
   the map from `ReplayMap` on desktop, in the `RaceStatus` bar on phones.
6. **Rain** (app): `RainOverlay`, `rain-fall` keyframes and a `rain` utility in
   `src/styles/motion.css`, rendered from `ReplayMap`.
7. **Driver panel shell** (app): `DriverPanel`, `DriverPanelHeader`, `ReplayLayout` `panel` slot
   between map and controls, `ReplayStage` wiring, `TowerRow` `aria-expanded` / `aria-controls`,
   focus to Close on keyboard open and back on close, Escape order with the shortcuts popover,
   shortcut copy, motion constants. Tests for open / switch / close by mouse and keyboard.
8. **Stints and laps** (app): `DriverLapsView`, `StintStrip`, `LapTable`, `LapTableRow` with the
   live row, `SectorTime` `mark` (and `FastestLapsRow`), `--color-personal-best` in
   `src/styles/tokens.css` (#22c55e, the flag green: 8.9:1 on `bg`).

## Acceptance criteria

Top bar and tower header

- **AC1** From 640px up the page header is one line (back link, "Replay", round and date) at
  1024, 1440 and 1920 wide; on phones it's the back link alone. The `h1` still names the race for
  screen readers.
- **AC2** On desktop the timing tower starts with a header: "LAP n/total" with the lap at
  `text-4xl` and the track status chip on the right; it shows the leader's lap and the status at
  every moment, as the old top bar did.
- **AC3** The race clock is in the controls bar at every width and still ticks every second at 1×;
  its desktop box fits the race time only ("0:00:00", "2:59:59"), before lights out it shows
  "−0:08" (screen readers still hear "Lights out in 0:08"), and the scrubber's length doesn't
  change as the clock text changes.
- **AC4** The tower's Interval / Leader toggle is 32px tall and still works by mouse and arrow
  keys.
- **AC5** At 1920×911 and 1440×900 a 22-car race (Qatar 2026) shows every tower row without the
  tower scrolling, and the tower's bottom edge is level (±1px) with the controls' bottom edge; at
  1024×768 the tower scrolls inside itself and still ends level with the controls.
- **AC6** At 375px, the lap and status chip sit in a bar above the map with the weather chip
  under them (on desktop the weather chip is over the map instead); no horizontal overflow anywhere on the page.
- **AC7** The landing page's preview (`PreviewStage`) looks and works as before (lap counter and
  race clock at today's size and place).
- **AC8** The keyboard shortcuts are reachable on desktop from the top bar and on phones under the
  controls, list the same shortcuts, and close with Escape (before the driver panel does).
- **AC9** Skeleton to player swaps shift nothing: header, tower header, toggle, rows and controls
  are the same size in `ReplaySkeleton` and the loaded player, at 375px and 1920px.
- **AC33** Every tower row (and the landing preview's) starts with its position in a box the
  full height of the row, 2rem wide, the number centred in tabular figures, so 1 to 9 and 10 to 22
  line up and the tower's left edge is even. The overtake flash fills the box. Row heights, the
  22-car fit and the level bottom edge are as before.

Weather

- **AC10** `GET /api/replays/9636` returns `version: 4` and a non-empty `weather` whose first time
  is 0 and whose readings are about 600 tenths apart; `/api/replays/9839` and `/api/replays/11428`
  have no reading with `rain` 1.
- **AC11** A clean timeline build makes 14 OpenF1 requests (counted in `assembleTimeline`'s test
  with a fake fetch).
- **AC12** On São Paulo 2024 the weather chip, over the map's top-left corner (the bar's second
  row on phones), shows the air and track
  temperature, humidity and wind (m/s, one decimal) of the latest reading at or before the
  moment; seeking to another minute changes them. It fits with Rain showing, doesn't cover the
  mute button, the Play overlay or the approximate-positions note, and stays above the rain.
- **AC13** At a wet moment in São Paulo 2024 the chip shows "Rain" and rain falls over the map;
  at 16:54:30 UTC (a dry reading) the rain fades out and "Rain" goes; Abu Dhabi 2025 shows
  neither.
- **AC14** The wind arrow points downwind on the drawn map: a test reading with
  `windDirection: 0` on a track whose `north` is −90 points down; turning `north` by 90° turns the
  arrow by 90°.
- **AC15** Paused at a wet moment, the streaks stand still; Play starts them again.
- **AC16** With reduced motion no rain is drawn and the chip still shows "Rain".
- **AC17** A screen reader reads the chip as one sentence, including "raining" while wet and the
  wind's compass direction; the chip isn't a live region.

Driver panel

- **AC18** Clicking a tower row opens the panel for that driver between the map and the controls
  and pins the car (larger marker, as today); another row switches it; the same row, Close or
  Escape closes it and unpins. The tower stays fully visible and clickable while it's open.
- **AC19** With the panel open, the map shrinks to fit and every car stays visible: at 1024×768,
  1440×900 and 1920×911 nothing overflows and the tower still ends level with the controls; the
  lap table scrolls inside the panel and the panel's height doesn't change as laps are added.
- **AC20** Keyboard: Enter on a row opens the panel with focus on Close; Escape closes it and
  returns focus to the row; every control shows the focus ring; the lap list scrolls with the
  arrow keys after tabbing to it. The row button has `aria-expanded` and `aria-controls`.
- **AC21** Spoiler-free laps: paused at any moment, the completed rows are exactly the driver's
  laps whose end is at or before it, newest first.
- **AC22** Live row: while the driver is running, the top row is their current lap with the live
  dot; its S1 appears when the replay passes lap start + S1 and S2 when it passes start + S1 + S2
  (each within 0.25 s of replay time while playing, exactly when paused after a seek); S3 and Time
  stay empty until the line, then the row becomes a completed lap and a new live row appears.
  There's no live row before lights out, after the driver finishes, or once they're OUT or DSQ.
- **AC23** Spoiler-free stints: the list shows the stints begun up to the driver's current lap,
  the one in use as "Lap N on" with the compound the tower shows for them; the strip shows nothing
  beyond the current lap. Each stint shows its age when fitted ("New" or "Used, 3 laps").
- **AC24** Purple and green: a sector (live or completed) is purple only if no driver has shown a
  quicker one of that sector by the moment, green only if it's the driver's quickest so far and
  not purple; lap times the same over completed laps. Seeking back before a quicker time turns the
  earlier one purple again. Covered by a unit test with hand-made laps, and by eye on Abu Dhabi
  2025.
- **AC25** Laps during which the car entered the pit lane carry a PIT tag.
- **AC26** Sector times use `SectorTime`; the race result page's Fastest laps tab looks and reads
  as before.
- **AC27** At 375px the panel sits between the map and the sticky controls, 280px tall, its five
  columns fit with no horizontal scroll, long names wrap, and opening it scrolls it into view.
- **AC28** With reduced motion, the panel, rows, sectors and stint segments appear without moving
  (fades only) and the wind arrow turns instantly.
- **AC29** A retired driver shows their completed laps and stints and the OUT tag, no live row,
  and never their untimed retirement lap. A DNS driver shows "No laps yet."

Payload and checks

- **AC30** The landing page's opening-lap excerpt has empty `weather`, `sectors` and `lapTimes`.
- **AC31** Each test race's gzipped v4 payload is at most 13 KB larger than v3 (146.3, 147.6 and
  145.1 KB); the PR lists the three measured sizes.
- **AC32** `npm run typecheck`, `npm run lint`, `npm run format:check`, `npx vitest run` and
  `npm run build` pass.

## QA notes

- The first weather reading is about an hour before lights out, so time 0 always has one; check
  the chip at time 0 and at the end (`End`).
- São Paulo 2024 has a red flag (around lap 33) while wet: tint and rain together; start lights
  and the Play overlay stay above the rain. During the red flag no sectors complete: the live row
  sits still.
- Rain at 60×: one replay minute is a second; the 16:54 UTC dry minute flickers off and on. A
  fade, not a flash, with no dropped frames (Performance panel, compositor only).
- At 60× sectors complete many times a second across the field: the panel updates at most 4
  times a second and the page stays smooth.
- Pit stops under the Safety Car, double stacks, a drive-through (pit-lane span, no tyre change):
  PIT tag without a new stint.
- Lap 1: OpenF1 often has no S1 or lap time; "–" cells, no colour; the live S2 waits for the lap
  to complete.
- A lapped car's last lap ends after the leader's flag: it completes when they cross the line,
  after the tower switches to the classification; then the live row goes.
- Switching drivers while a live row is entering; seeking backwards removes rows and sectors with
  no flash of wrong colours; scrubbing with the pointer held: the panel follows, nothing animates
  on long jumps.
- Every speed (1× to 60×), Shift + arrows, Home / End.
- Long names (Kimi Antonelli, Nico Hülkenberg, Gabriel Bortoleto) at 375px in the panel header.
- Page hidden and shown again, leaving and coming back: the panel and shortcuts list are closed.
- OpenF1 doesn't mark deleted lap times: purple can differ from the official fastest lap.
- The tower header at 1024px with "Virtual Safety Car": nothing overlaps. The weather chip at
  1024px, at the grid when the start lights are up, and with the driver panel open.
- Screen reader: the tower header ("Lap 12 of 63", status), the panel's heading, stints list,
  table headers, "in progress", "Fastest", "Personal best".

## Screenshots

| Shot                    | Route                          | Viewport  | Motion | Steps                                                                       |
| ----------------------- | ------------------------------ | --------- | ------ | --------------------------------------------------------------------------- |
| topbar-desktop          | `/races/2026/qatar/replay`     | 1920×911  | off    | Wait for the map; Shift + → 10 times (lap 10); pause                        |
| topbar-1440             | `/races/2026/qatar/replay`     | 1440×900  | off    | Same as above                                                               |
| topbar-1024             | `/races/2026/qatar/replay`     | 1024×768  | off    | Same as above                                                               |
| topbar-mobile           | `/races/2026/qatar/replay`     | mobile    | off    | Same as above                                                               |
| preview-landing         | `/`                            | desktop   | off    | Skip the intro; wait for the preview                                        |
| weather-dry-desktop     | `/races/2025/abu-dhabi/replay` | desktop   | off    | Lap 10 via Shift + →; pause                                                 |
| rain-desktop            | `/races/2024/sao-paulo/replay` | desktop   | on     | Lap 20 (wet); play 2 s at 1×; capture while playing                         |
| rain-mobile             | `/races/2024/sao-paulo/replay` | mobile    | on     | Same as above                                                               |
| rain-reduced-motion     | `/races/2024/sao-paulo/replay` | desktop   | off    | Reduced motion emulated; lap 20; pause: no rain, chip says Rain             |
| panel-desktop           | `/races/2025/abu-dhabi/replay` | 1920×911  | off    | Lap 40; play until P1's S1 shows in the live row; pause; click the P1 row   |
| panel-1440              | `/races/2025/abu-dhabi/replay` | 1440×900  | off    | Same as above                                                               |
| panel-1024              | `/races/2025/abu-dhabi/replay` | 1024×768  | off    | Same as above                                                               |
| panel-mobile            | `/races/2025/abu-dhabi/replay` | mobile    | off    | Lap 40; pause; scroll to the tower; tap P1                                  |
| panel-wet-stints-mobile | `/races/2024/sao-paulo/replay` | mobile    | off    | Lap 45; pause; tap P1 (intermediates, several stints)                       |
| panel-grid              | `/races/2026/qatar/replay`     | desktop   | off    | At the grid (time 0), click any row: "No laps yet", starting tyre only      |

## Open questions

None.

## Decisions

Made by the user before this spec (2026-12-08):

- Weather: add OpenF1 `weather` to the timeline build (+1 request, 13 → 14; about 35 KB per race
  from OpenF1, one reading a minute). Fields: air and track temperature, humidity, wind speed and
  direction, rainfall.
- A weather chip: air and track temperature, humidity, and wind speed with an arrow turned to
  match the map's orientation. Changed 2026-12-08: on desktop it sits over the map's top-left
  corner, not in the tower (weather is about the track); on phones it stays in the status bar.
- A light rain effect over the track map while the latest reading says it's raining; on or off
  only. None with reduced motion; the chip still says it's raining.
- Test races: São Paulo 2024 (wet: 117 of 201 readings), Abu Dhabi 2025, Qatar 2026.
- Clicking a driver in the tower opens a panel (clicking already pins the driver and highlights
  their car). The panel has a stint strip (compound, lap range, tyre age when fitted, from
  `stints`) and a lap table with S1, S2, S3 and lap time (from `laps`).
- The Zod schemas keep sectors, speed-trap speeds and tyre age (sectors and tyre age already
  were; this PR adds the speed traps).
- Purple marks the fastest in the race and green the driver's personal best.
- No spoilers: only what's completed by the current replay time; stints up to the current lap;
  colours from what's completed so far across all drivers; everything follows playing and seeking.
- Reuse `SectorTime`. Leave room for a later Telemetry tab (separate PR). Works at 375px and by
  keyboard. Stay within 30 requests a minute, bump the version, keep the payload small and
  measure it, follow CLAUDE.md.

- Controls clock: the box fits the race time only; before lights out it shows '−0:08' (screen
  readers still hear 'Lights out in 0:08'), so the scrubber gets the space back on desktop (user,
  2026-12-11).

Answers to the spec's first open questions (2026-12-08):

1. Weather chip: first under the track status chip in the tower header, then (2026-12-08, see
   Decisions) over the map's top-left corner on desktop, in the status bar on phones.
2. Wind speed in m/s.
3. Rain freezes while paused and starts again on Play.
4. Speed-trap speeds: not this time. The schema keeps them; not in the payload or the UI.
5. One-minute rain changes are shown as reported, no smoothing.
6. Lap in progress: yes, a live top row. S1 and S2 appear as the driver completes each sector,
   no lap time until the line; a sector shows only once the replay passes its end (lap start plus
   the sectors before it). Chosen for colours: each sector is marked against all sectors shown so
   far, live ones included, across all drivers; lap times against completed laps. The store counts
   shown sectors (`sectorsShown`), so the panel re-renders only on a sector or lap completion.
7. Panel open is the same as car pinned: one state.
8. The panel goes under the map, not over it: a fixed-height panel (about 280px, tuned to
   `clamp(200px, 32dvh, 300px)`) between the map and the controls, its lap table scrolling
   inside; the map shrinks to fit; the tower stays visible and clickable. Phones stack the same
   way. Must work at 1024×768 and 1440×900 with the tower level with the controls.
9. Newest lap first, the live row on top.
10. Pit laps get a small PIT tag.
11. New scope: the replay top-bar redesign agreed on 2026-12-03. Tower header with a big
    "LAP 12/63" and the track status chip; race clock in the controls bar;
    page header is the back link and a one-line title; slimmer Interval / Leader toggle so 22 cars
    fit at 1080p with rows between 28px and 36px and the tower level with the controls; a phone
    equivalent; the landing preview's `LapCounter` keeps working. Its own app stage before the
    weather chip.

Answers to the second open questions (2026-12-08):

A. Keyboard shortcuts on desktop: a "Keyboard shortcuts" disclosure at the right end of the
   one-line page header, its list opening over the map, so the tower spans the full height and 22
   cars fit at 1920×911 and 1440×900. Phones keep it under the controls.
B. On phones the panel sits between the map and the controls (same order as desktop), and opening
   it scrolls it into view.

Answers to the builder's questions (2026-12-08):

- A weather reading with a missing or null temperature, humidity or wind figure is skipped and
  the rest are kept (the OpenF1 client parses weather row by row and logs a warning); weather
  never fails the timeline build. If every reading is bad, the race has an empty `weather`.
- Any `rainfall` above 0 counts as raining.

Added 2026-12-08, after the build started:

- Tower position boxes: each position sits in a fixed-width box (a step lighter than the row) flush with the row's left edge and as tall as the row, replacing the right-aligned
  number. P1 looks like every other row. The green / red overtake flash fills the box. The landing
  preview shares `TowerPosition`, so it gets the boxes too.
- Tower rows as bars (2026-12-08): each row is one bar, `bg-bar` (`#1e1e20`, clearly lighter than
  the tower panel; new token), with the position box as its lighter left end (`bg-bar-end`,
  `#2c2c2f`). The team dot keeps its filled or ring look (it matches the car markers on the map),
  names stay white, no team stripe. Hover, highlighted and pinned are white overlays on the bar
  (6%, 8%, 12%); OUT / DSQ text is `text-faint` (4.7:1 on the bar) and `text-muted` once lit.
  Row heights and gaps are unchanged, and the landing preview's rows get the same bar.

Settled in planning (technical):

- Sectors and lap times travel in the timeline, not a separate route; sector end times are worked
  out in the browser.
- Map north comes from OpenF1's axes (east / north, checked on Las Vegas 2025) through the
  outline's rotation.
- Opening the panel changes the map's height at once, with the panel fading in, because a layout
  animation would distort the map's SVG.
- The tower header is one component rendered in two places (tower on desktop, a bar above the
  map below `lg`), one hidden by CSS at each size.
