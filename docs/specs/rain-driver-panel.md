# Rain and the driver panel

Status: Approved
Branch: `feature/rain-driver-panel`

The follow-up to `weather-driver-panel` (PR #12, which shipped stages 1–5: weather in the timeline,
timeline v4, decoding and `driverLapsAt`, the top-bar redesign and the weather chip). This PR is
that spec's stages 6–8: rain over the map, the driver panel shell, and its stints and laps. The
v4 timeline already carries every figure needed, so there are no data or route changes. The
earlier spec is at `git show 2188338:docs/specs/weather-driver-panel.md`; what follows restates
the parts this PR builds, updated to the code as it is now.

## Why

The weather chip says "Rain", but nothing on the map shows it. And the tower shows where each
driver is, not how their race is going. This adds light rain over the map while it rains, and a
panel for any driver clicked in the tower: their tyre stints, every lap completed so far, and the
lap they're on, sector by sector, coloured like live timing. All of it stays spoiler-free.

## Scope

In:

- A light rain effect over the map panel while the latest reading says it's raining. Frozen while
  paused or scrubbing. None with reduced motion.
- A driver panel under the map that opens when a tower row is clicked: a header, a stint strip
  and list, and a lap table (Lap, S1, S2, S3, Time) with a live row for the lap in progress,
  purple (fastest so far) and green (personal best so far), and PIT tags. Built so a Telemetry
  view can be added later.
- The tower row's click opens the panel as well as pinning the car (one state); Escape, the same
  row, or Close closes it.
- `SectorTime` takes a `mark` instead of `isFastest`; a `--color-personal-best` token.

Out (not this time):

- The Telemetry tab (on-demand `car_data`): a later PR. This only leaves room for it.
- Speed-trap speeds in the UI. Smoothing the rain readings. Resizing the panel by dragging.
- Any change to the timeline, its version, or OpenF1 requests.

## How it works

Route: `/races/[year]/[slug]/replay` (São Paulo 2024 for rain, Abu Dhabi 2025 for the panel).

### Rain over the map

- While the latest reading at the replay's moment (`timeline.weather[tower.weather]`) is
  `raining`, light rain falls over the map panel: thin white streaks slanted 12° at low opacity in
  two layers (near: bigger, faster, brighter; far: smaller, slower, fainter), over the track and
  cars but under the weather chip, the start lights, the Play overlay, the mute button and the
  approximate-positions note.
- Decorative: `aria-hidden`, `pointer-events-none`. The chip says it's raining.
- On or off only (rainfall is 0 or 1), shown as reported, so São Paulo 2024's single dry minute at
  16:54 UTC stops the rain (and the chip's Rain) for that minute.
- Paused or scrubbing: the streaks freeze where they are; Play starts them again.
- New `RainOverlay` in `src/components/replay/RainOverlay/`, rendered by `ReplayMap` after
  `TrackMap`, before the weather chip.

### Driver panel: opening and closing

- Clicking (or Enter / Space on) a tower row opens the panel for that driver and pins the car, as
  `togglePin` does today. Open is the same as pinned: one state (`pinned` in the replay store).
- The same row again, the panel's Close button, or Escape (`useEscapeKey(unpin)` in
  `TimingTower`, already there) closes it and unpins. Another row switches the panel to that
  driver.
- The row button changes from `aria-pressed` to `aria-expanded` plus `aria-controls` (the panel's
  id, while it's open).
- Keyboard: opening from the keyboard (a click with `event.detail === 0`) moves focus to the
  panel's Close button. Closing while focus is in the panel (Close or Escape) returns focus to
  that driver's tower row. A mouse click leaves focus where it is, so you can click down the
  tower.
- Escape with the desktop shortcuts list open closes only the list (`usePopover` already takes
  Escape in the capture phase).
- `ShortcutList`: **Esc** "Unpin a car" becomes "Close the driver panel".
- Leaving the page resets the store (`useResetReplayOnHide`), which closes the panel.

### Driver panel: where it sits

- Desktop (`lg` up): between the map panel and the controls, full width of the left column, in
  the flow. Height `clamp(200px, 32dvh, 300px)`. The map panel shrinks to the space left (its SVG
  already scales to its box). The tower is untouched and stays level with the controls.
- Phones and up to `lg`: the same order (map, panel, sticky controls), 280px tall. On opening, the
  page scrolls so the panel's top sits just under the site header (smooth; instant with reduced
  motion).
- `ReplayLayout` gets a `panel` slot in the left column between the map panel and the controls
  wrapper, not inside the map panel (`overflow-hidden` and `backdrop-filter` there). The slot
  renders nothing while no driver is pinned.
- Inside: a row from `@xl` container width (header and stints on the left, 260px; the lap table
  filling the rest and scrolling inside), a column below that (header, stints, then the scrolling
  table). The panel never scrolls as a whole; only the table body does.

### Driver panel: content

A `<section id>` labelled by its heading, `panel` styling, `rounded-xl`:

1. **Header**: the team colour bar (`TeamBar`), the driver's full name as an `h2` (wraps, never
   truncated), the code and team in `text-muted`, then the tower position ("P3", or the PIT / OUT
   / DSQ tag the tower shows) and the current tyre (`TyreBadge` plus its age via
   `formatTyreAge`: the current stint's `tyreAgeAtStart` plus the laps completed on it). Close (×,
   `aria-label="Close"`) top right, 44px tap area.
2. **Stints**: a strip standing for laps 1 to the race's total. Each stint is a segment from its
   first lap to its last lap so far, filled in its compound colour (`--color-tyre-*`) with the
   letter inside when at least 20px wide; laps not raced yet are an empty track (`bg-line`). The
   strip is `aria-hidden`. Under it, a list: `TyreBadge`, "Laps 1–32" and the age when fitted
   ("New" or "Used, 3 laps"; nothing when unknown). The stint in use reads "Lap 33 on".
3. **Laps**: a `<table>` (sr-only caption "Laps"), columns **Lap**, **S1**, **S2**, **S3**,
   **Time**, newest first, header row sticky in the scrolling body. Times via `formatSector` and
   `formatLapTime`; "–" where OpenF1 has none.
   - **Live row** (top), from `driverLapsAt(...).live`: its lap number has a small static
     `--color-signal` dot (sr-only "in progress"). Sectors appear as they show; cells not shown
     yet are a faint "·". When the lap completes the row becomes a completed lap in place (same
     key) and a new live row appears above it.
   - **Completed rows**: `driverLapsAt(...).laps`.
   - **Purple and green**: from each cell's `mark`. `fastest`: `text-fastest`, sr-only "
     Fastest". `personal`: `text-personal-best`, sr-only " Personal best". Otherwise
     `text-muted`.
   - **PIT**: a small tag after the lap number on `pitted` laps, including the live row.
   - No laps and no live row (the grid, a DNS): "No laps yet."
   - At 375px the five columns fit with no horizontal scroll. The scroll container is focusable
     (`tabIndex={0}`, labelled "Laps") for keyboard scrolling.

`SectorTime` (`src/components/race/SectorTime/`): `isFastest: boolean` becomes `mark: TimeMark`
(`'fastest' | 'personal' | null`); `FastestLapsRow` passes `'fastest'` or `null`, and its page
looks and reads as before. The Time cell uses the same mark styling through a shared helper beside
`SectorTime`, not a copy.

Room for Telemetry: `DriverPanel` is the shell (header, Close, an optional view switch, the
body); `DriverLapsView` is the body. `DRIVER_PANEL_VIEWS` in the panel's `constants.ts` holds
`{ value: 'laps', label: 'Laps' }`. With one view no switch renders.

The panel reads `pinned`, `tower.sectorsShown`, `tower.clock` and the pinned driver's tower row
from the store, and calls `driverLapsAt(timeline, { driver, shown, status, started })`. So it
re-renders only when a sector or lap completes or the row changes (at most 4 times a second).

## Motion

Springs go in `src/constants/motion.ts`; CSS keyframes in `src/styles/motion.css`.

- **Rain**: two tiled streak layers (inline SVG backgrounds), each one tile taller than the panel
  and sitting one tile above it, fall one tile per loop (`translateY(0)` → `translateY(tile)`),
  `linear`, 0.7 s near (220px tile) and 1.1 s far (140px tile), so the loop never shows a seam.
  Only `transform` moves; `will-change: transform`. The overlay fades in over 0.6 s and out over
  0.8 s, ease-out (Motion opacity, `AnimatePresence`). Paused or scrubbing:
  `animation-play-state: paused` via `data-paused`. Changed from the earlier spec's "each twice
  the panel's height": a tile-height loop is lighter and seamless at any panel size.
- **Panel open / close**: the map's height changes at once (a `layout` animation would scale the
  map's SVG). The panel fades in (opacity 0 → 1, 0.2 s ease-out) while its content rises from
  `y: 8` (spring `bounce: 0.15, visualDuration: 0.3`, `DRIVER_PANEL_SPRING`). Close: no exit
  animation; the panel and its space go together.
- **Switching driver while open**: the content cross-fades (keyed by driver, opacity 0.15 s
  ease-out); the panel itself stays.
- **New live row**: enters at the top from `y: -6, opacity: 0`, spring `bounce: 0.2,
visualDuration: 0.3` (`LAP_ROW_ENTER_SPRING`); the rows below slide down (`layout="position"`,
  `TOWER_REORDER_SPRING`). A sector appearing in the live row fades in (opacity, 0.15 s
  ease-out). On a long seek (`jumped`) everything appears without animation.
- **Purple / green changes**: `transition-colors` 150 ms ease-out.
- **Stint strip**: the current stint's segment grows with each lap: `scaleX` from
  `transform-origin: left`, spring `bounce: 0, visualDuration: 0.35`; a new stint grows from
  `scaleX: 0`. None on a long seek. (Segments are positioned by `left` / `width` percentages set
  without animation; only `scaleX` animates.)
- **Reduced motion**: `MotionConfig reducedMotion="user"` makes the springs instant and keeps the
  opacity fades. `RainOverlay` checks `useReducedMotion()` and renders nothing; its keyframes also
  sit behind `@media (prefers-reduced-motion: no-preference)`. The scroll into view on phones is
  instant.

## Data and rendering

None. No OpenF1, route, cache, `<Suspense>` or timeline changes: everything comes from the v4
timeline already in the browser (`timeline.weather`, `timeline.driverLaps`, `timeline.stints`,
`bestSector`, `bestLap`) through `driverLapsAt` and the store's `tower` view. New client
components (all inside the replay's existing client tree): `RainOverlay`, `DriverPanel`,
`DriverPanelHeader`, `DriverLapsView`, `StintStrip`, `LapTable`, `LapTableRow`. `ReplayLayout`
stays a plain component.

## Stages

1. **Rain** (app): `RainOverlay`; the `rain-near`, `rain-far`, `rain-layer` utilities and
   `rain-fall` keyframes in `src/styles/motion.css` (from the stash); rendered from `ReplayMap`.
   Tests: raining / dry, paused, reduced motion.
2. **Driver panel shell** (app): `DriverPanel`, `DriverPanelHeader`, `ReplayLayout` `panel` slot,
   `ReplayStage` wiring, `TowerRow` `aria-expanded` / `aria-controls`, focus to Close on keyboard
   open and back to the row on close, phone scroll into view, shortcut copy, motion constants.
   Body is a placeholder until stage 3. Tests: open / switch / close by mouse and keyboard, focus,
   Escape with the shortcuts list open.
3. **Stints and laps** (app): `DriverLapsView`, `StintStrip`, `LapTable`, `LapTableRow` with the
   live row; `SectorTime` `mark` (and `FastestLapsRow`); `--color-personal-best` (#39ff6a) in `src/styles/tokens.css`. Tests: rows, live row, marks, PIT, empty state, retired.

## Acceptance criteria

Rain

- **AC1** At a wet moment in São Paulo 2024 rain falls over the map and the chip shows "Rain"; at
  16:54:30 UTC (a dry reading) the rain fades out with the chip's Rain; Abu Dhabi 2025 shows
  neither. The rain is under the weather chip, start lights, Play overlay, mute button and
  approximate note, and takes no pointer events.
- **AC2** Paused (or holding the scrubber) at a wet moment, the streaks stand still; Play starts
  them again.
- **AC3** With reduced motion no rain is drawn and the chip still shows "Rain".

Driver panel

- **AC4** Clicking a tower row opens the panel for that driver between the map and the controls
  and pins the car (larger marker, as today); another row switches it; the same row, Close or
  Escape closes it and unpins. The tower stays fully visible and clickable while it's open.
- **AC5** With the panel open the map shrinks to fit and every car stays visible: at 1024×768,
  1440×900 and 1920×911 nothing overflows the page and the tower still ends level (±1px) with the
  controls; the lap table scrolls inside the panel, and the panel's height doesn't change as laps
  are added.
- **AC6** Keyboard: Enter on a row opens the panel with focus on Close; Escape closes it and
  returns focus to the row; with the desktop shortcuts list open, Escape closes only the list.
  Every control shows the focus ring; the lap list scrolls with the arrow keys after tabbing to
  it. The row button has `aria-expanded` and, while open, `aria-controls` naming the panel.
- **AC7** Spoiler-free laps: paused at any moment, the completed rows are exactly the driver's
  laps whose end is at or before it, newest first.
- **AC8** Live row: while the driver is running, the top row is their current lap with the live
  dot; its S1 appears when the replay passes lap start + S1, S2 at start + S1 + S2 (within 0.25 s
  of replay time while playing, exactly when paused after a seek); S3 and Time stay "·" until the
  line, then the row becomes a completed lap and a new live row appears. No live row before
  lights out, after the driver finishes, or once they're OUT or DSQ.
- **AC9** Spoiler-free stints: the list shows the stints begun up to the driver's current lap, the
  one in use as "Lap N on" with the compound the tower shows; the strip shows nothing beyond the
  current lap. Each stint shows its age when fitted ("New" or "Used, 3 laps"). The header's tyre
  age matches the stint in use.
- **AC10** Purple and green: a sector (live or completed) is purple only if no driver has shown a
  quicker one of that sector by the moment, green only if it's the driver's quickest so far and
  not purple; lap times the same over completed laps. Seeking back before a quicker time turns
  the earlier one purple again. Screen readers hear "Fastest" / "Personal best".
- **AC11** Laps during which the car entered the pit lane carry a PIT tag.
- **AC12** Sector times use `SectorTime`; the race result page's Fastest laps tab looks and reads
  as before.
- **AC13** At 375px the panel sits between the map and the sticky controls, 280px tall, opening it
  scrolls it into view, its five columns fit with no horizontal scroll, and long names (Kimi
  Antonelli, Nico Hülkenberg) wrap.
- **AC14** With reduced motion the panel, rows, sectors and stint segments appear without moving
  (fades only).
- **AC15** A retired driver shows their completed laps and stints and the OUT tag, no live row,
  and never their untimed retirement lap. At the grid (time 0) the panel shows "No laps yet." and
  the starting tyre only.
- **AC16** `npm run typecheck`, `npm run lint`, `npm run format:check`, `npx vitest run` and
  `npm run build` pass.

## QA notes

- São Paulo 2024: red flag around lap 33 while wet: tint and rain together; start lights and the
  Play overlay above the rain. During the red flag no sectors complete: the live row sits still.
- Rain at 60×: the 16:54 UTC dry minute flickers off and on as a fade, not a flash; only
  `transform` and `opacity` animate.
- At 60× sectors complete many times a second: the panel updates at most 4 times a second.
- Pit stops under the Safety Car, a drive-through (pit-lane span, no tyre change): PIT tag
  without a new stint.
- Lap 1: OpenF1 often has no S1 or lap time: "–" cells, no colour.
- A lapped car's last lap ends after the leader's flag.
- Switching drivers while a live row is entering; seeking backwards removes rows and sectors with
  no flash of wrong colours; scrubbing with the pointer held: the panel follows, nothing animates
  on long jumps.
- Every speed (1× to 60×), Shift + arrows, Home / End.
- Page hidden and shown again, leaving and coming back: the panel is closed.
- The weather chip at 1024px with the driver panel open.
- Screen reader: the panel's heading, stints list, table headers, "in progress", "Fastest",
  "Personal best".

## Screenshots

| Shot                    | Route                          | Viewport | Motion | Steps                                                                     |
| ----------------------- | ------------------------------ | -------- | ------ | ------------------------------------------------------------------------- |
| rain-desktop            | `/races/2024/sao-paulo/replay` | desktop  | on     | Lap 20 (wet); play 2 s at 1×; capture while playing                       |
| rain-mobile             | `/races/2024/sao-paulo/replay` | mobile   | on     | Same as above                                                             |
| rain-reduced-motion     | `/races/2024/sao-paulo/replay` | desktop  | off    | Reduced motion emulated; lap 20; pause: no rain, chip says Rain           |
| panel-desktop           | `/races/2025/abu-dhabi/replay` | 1920×911 | off    | Lap 40; play until P1's S1 shows in the live row; pause; click the P1 row |
| panel-1440              | `/races/2025/abu-dhabi/replay` | 1440×900 | off    | Same as above                                                             |
| panel-1024              | `/races/2025/abu-dhabi/replay` | 1024×768 | off    | Same as above                                                             |
| panel-mobile            | `/races/2025/abu-dhabi/replay` | mobile   | off    | Lap 40; pause; scroll to the tower; tap P1                                |
| panel-wet-stints-mobile | `/races/2024/sao-paulo/replay` | mobile   | off    | Lap 45; pause; tap P1 (intermediates, several stints)                     |
| panel-grid              | `/races/2026/qatar/replay`     | desktop  | off    | At the grid (time 0), click any row: "No laps yet", starting tyre only    |

## Open questions

None: every product question was settled in the earlier spec (see Decisions).

## Decisions

Carried over from `weather-driver-panel` (user, 2026-12-08 unless dated):

- Rain: on or off only, shown as reported (no smoothing), frozen while paused, none with reduced
  motion (the chip still says Rain).
- Clicking a tower row opens the panel and pins the car: one state.
- The panel goes under the map, not over it: fixed height (`clamp(200px, 32dvh, 300px)`, 280px on
  phones), the lap table scrolling inside, the map shrinking to fit, the tower visible and
  clickable. On phones it sits between the map and the controls and scrolls into view on opening.
- Lap table: newest first, a live row on top whose S1 and S2 appear as each sector ends, no lap
  time until the line. Each sector is marked against all sectors shown so far, live included,
  across all drivers; lap times against completed laps.
- Purple = fastest so far, green = personal best so far. PIT tag on pit laps.
- No spoilers: only what's completed by the replay's moment; stints up to the current lap.
- Reuse `SectorTime`; leave room for a later Telemetry tab; works at 375px and by keyboard.
- The rain loops one tile height instead of moving a layer twice the panel's height (2026-12-11,
  from the stashed build).
- This follow-up runs as its own PR on a fresh spec (user, 2026-12-08 split; 2026-12-13 run).
- Three different greens, as in F1 (user, 2026-12-13): intermediates move to Pirelli's darker
  #43b02a (everywhere the tyre shows), personal best is a bright timing green #39ff6a, and the
  green flag and overtake flash keep #22c55e.
- Builder's calls (2026-12-13): `SectorTime` moves to `components/ui` (now shared by the race
  page and the replay) and gains `kind: 'lap'` for the Time cell; marked times say " Fastest
  sector" / " Fastest lap" / " Personal best" as the result page already did. In a narrow panel
  the stint list scrolls with the lap table (one region, labelled "Laps"), so the table keeps its
  room at 280px. Switching driver fades the new content in without fading the old one out, so
  the switch isn't delayed. The `DRIVER_PANEL_VIEWS` list waits for the second view.
- Phones show stints as compact chips (user, 2026-12-13): tyre badge, "1–32" ("33–" for the one
  in use) and a small "New" / "Used 3", about three to a line at 375px, read out in full by
  screen readers. The wide panel keeps "Laps 1–32 Used, 3 laps".
