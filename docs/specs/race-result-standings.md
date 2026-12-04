# Race result: tabs for classification, fastest laps and championship

Status: Approved
Branch: `feature/race-result-standings`

## Why

The race page tells you who won but not what it meant, and stacking more tables under the
classification would make it an endless scroll. So the race page keeps its hero and podium on
top, and the detail moves into three tabs underneath: **Classification**, **Fastest laps** and
**Championship**. Each tab has its own URL.

- **Fastest laps:** every driver's quickest lap, with sectors, the lap it was set on and the
  tyre.
- **Championship:** the drivers' and constructors' standings after the race, with points
  gained and places up or down. The rows slide from the old order to the new one, the way the
  TV graphic does.

Everything is built on the server from a few small OpenF1 requests, fetched only when its tab
is opened, and cached for good. The replay is not touched.

## Scope

In:

- **Tabs on the race page** (`/races/[year]/[slug]`), finished races only, under the hero and
  podium. Each tab is its own URL:
  - `/races/[year]/[slug]`: Classification, the default; today's table.
  - `/races/[year]/[slug]/fastest-laps`: Fastest laps.
  - `/races/[year]/[slug]/championship`: Championship.
  - Each one is linkable, Back and Forward work, and each has its own metadata.
- **A shared tab component.** `SeasonTabs`' links, sliding underline and styling are extracted
  into a `TabNav` in `components/ui`. The season tabs and the race tabs both use it.
- **The hero, podium and tab bar live in a layout**, so they stay mounted across tab switches
  with no reflow and no replayed entrance. The `/replay` sibling route is outside that layout
  and gets no tabs.
- **Fastest laps tab:** every driver's quickest lap, ranked. It shows the lap time, the gap to
  the fastest, S1/S2/S3, the lap number, and the tyre compound and its age on that lap. The
  fastest lap and the quickest value in each sector column are purple.
- **Championship tab:**
  - **Drivers** and **Constructors** tables, each with position, places gained or lost, name,
    points gained and total points.
  - Wide screens show the two side by side. Narrower screens get a **Drivers / Constructors**
    switch and show one at a time.
  - One **Before / After** toggle switches both tables. The rows slide between the two orders,
    and the change plays by itself once when the tab is opened.
- **Names for standings drivers who aren't in the race's classification**, looked up from the
  season's sessions up to and including this weekend's. This costs one extra request, and only
  when such a driver exists.
- **Fail soft:** missing or partial beta data, or an OpenF1 failure, only affects that tab's
  content. The hero, podium, tab bar and other tabs still work.
- **Lap and stint schemas** keep fields they currently drop (sector times, tyre age at the
  start of the stint). This is additive, and the replay timeline's output stays identical.

Out (not this time):

- **The replay page:** anything on it, including the top bar redesign, driver panel, telemetry
  and weather.
- **More lap data:** speed-trap and intermediate speeds, mini-sector colours (OpenF1 has none
  for races), and theoretical-best laps.
- **Extra views:** gap bars or charts in the fastest-lap table, and a season-long standings
  page.
- **Prefetching tab data before a click.** See "Data only when opened" under Data and
  rendering.
- **Penalties applied after we have cached a race:** the same policy as the classification.
  The `race-${sessionKey}` tag allows a manual revalidate.

## How it works

### Page structure (all three tabs)

From top to bottom:

1. **Hero** (`RaceHero`, unchanged).
2. **Podium** (`Podium`, unchanged, keeps its visible "Podium" heading).
3. **Tab bar.** A `<nav aria-label="Race results">` with three links: **Classification**,
   **Fastest laps** and **Championship**.
   - The current tab has `aria-current="page"` and the underline beneath it.
   - It looks like the season tabs: the same type, hairline `border-b border-line`, a 2px
     underline that slides, and a muted-to-text colour for the current tab.
   - It is sticky (`sticky top-0 z-20`, solid `bg-bg`), so it can be reached from
     anywhere in a long table (Decision 10).
4. **The tab's content.**
   - Each tab panel has an `h2` named after the tab, visually hidden, because the tab label is
     the visible title (Decision 11). The Classification tab's existing visible
     "Classification" heading becomes `sr-only` too.

Races that aren't finished (upcoming or pending):

- They show the hero only, as today: no podium and no tab bar.
- A direct visit to `/fastest-laps` or `/championship` for such a race redirects to the race
  page (Decision 9).
- Unknown races 404 as today.

### Tab bar (desktop and 375px)

- Three tabs of equal width, so the underline moves a whole tab per step:
  - `flex-1` at 375px: each about 114px, with "Classification" at `text-base` fitting on one
    line.
  - `sm:w-44 sm:flex-none` from 640px up, starting at the left like the season tabs.
- **Switching:**
  - A click moves the underline at once with `INDICATOR_SPRING`, before the new page arrives.
  - The URL changes (push) and the new tab's skeleton shows until its data streams in.
  - Back and Forward move the underline to the tab they land on, with the same spring.
- **Keyboard:** Tab and Shift+Tab move through the three links, each with the visible
  `focus-ring-inset`, and Enter opens one. Focus stays on the link that was used. Next.js's
  route announcer reads the new page title.
- **Scroll:** `Link`'s default behaviour.
  - If the tab panel's top is in view, the scroll position is kept.
  - If the user has scrolled past it (the sticky bar is stuck), the page scrolls to the new
    tab panel's top. The panel's `scroll-mt` equals the bar's height, so the content starts
    just under the stuck bar rather than behind it.
  - The hero and podium never move during a switch.
  - On a viewport tall enough to show the panel's top below the hero and podium, a switch from
    further down goes to the top of the page instead. This is Next's default, kept by the
    user's choice, not a bug.
- **Activity:** Next keeps up to 3 visited routes alive but hidden, so a tab you come back to
  shows exactly as you left it: toggles, switch and scroll inside the table. The layout (hero,
  podium, tab bar) is shared by the three tabs, so it is one instance and is never hidden
  during a tab switch.

### Classification tab (`/races/[year]/[slug]`)

Today's `Classification` table, unchanged apart from its heading becoming `sr-only`.

### Fastest laps tab (`/races/[year]/[slug]/fastest-laps`)

**Desktop:**

- One table in the classification panel style.
- Columns:
  - **Pos**.
  - **Driver**: `TeamBar`, code, full name.
  - **Lap**.
  - **Time**: `1:26.725`.
  - **Gap**: `+0.412`, empty for the fastest.
  - **S1**, **S2**, **S3**: `18.085`, or "–" when OpenF1 has none.
  - **Tyre**: `TyreBadge` plus age, for example "12 laps"; "New" at age 0.
- Ranked by lap time, with ties going to whoever set it first. Drivers with no timed lap come
  last, with "–" for every figure and no position.
- The overall fastest lap's Time is purple with sr-only "Fastest lap". In each of S1, S2 and S3,
  the quickest value among these laps is purple with sr-only "Fastest sector".

**375px:**

- Columns: Pos, Driver, Time, Tyre (badge only).
- The Driver cell has two lines: code and surname, then the sectors in `text-xs num
  text-muted` ("18.085 · 38.383 · 32.649", with sr-only "Sectors"). Purple is kept on the
  fastest sector values.
- The Time cell has two lines: the time, then "Lap 43" in `text-xs text-faint`.
- The Gap column is hidden. Everything wraps; nothing is truncated.
- This compact layout applies below `lg` (1024px), not only on phones: the nine columns don't
  fit before that.

### Championship tab (`/races/[year]/[slug]/championship`)

**Controls row:**

- A line in `text-sm text-muted` explains the comparison:
  - Normal round: "After round 21 · changes since round 20".
  - Sprint weekend: the same, followed by "· includes the sprint".
  - Round 1, or no earlier standings: "After round 1". The Before / After toggle and the change
    and +Pts columns are hidden because there is nothing to compare.
- The **Before / After** toggle (`SegmentedControl`, `aria-label="Standings before or after
  this race"`, After selected) sits on the right at its natural width. The line takes the
  rest of the row and wraps.
- The row keeps a minimum height (60px below `sm`, the toggle's 46px above), with or without
  the toggle, so the tables don't move when the skeleton gives way.

**Wide (≥ 1024px):**

- Two panels side by side (`lg:grid-cols-[7fr_6fr]`, and `xl:grid-cols-[3fr_2fr]` from 1280px,
  so team names fit on one line): **Drivers** on the left and
  **Constructors** on the right.
- Each panel has a visible `h3` and a real `<table>` in the classification panel style.
- There is no Drivers / Constructors switch at this width.

**Narrow (< 1024px, including 375px):**

- Above the controls row, a full-width `SegmentedControl` with **Drivers** and
  **Constructors** (`aria-label="Championship table"`, Drivers selected by default).
- It shows one panel at a time. The other panel is hidden with CSS (`max-lg:hidden`), so there
  is no JavaScript media query and no hydration mismatch. The `h3`s are `sr-only` here, since
  the switch names the table.
- Resizing to ≥ 1024px shows both panels and hides the switch. The switch's state is kept.
- At 375px:
  - Row 1 is the switch, full width.
  - Row 2 is the controls row: the line wraps on the left and Before / After sits on the right.
    If the line's three parts don't fit, it wraps to more lines; the toggle never shrinks.

**Tables:**

- Each table has a `<caption class="sr-only">`, for example "Drivers' championship after the
  São Paulo Grand Prix". The caption says "before" when the toggle is on Before.
- **Drivers columns:**
  - Wide: **Pos**, change, **Driver** (`TeamBar`, code, full name), **+Pts**, **Points**.
  - 375px: Pos, change, Driver (code and surname), +Pts, Pts (the `abbr` from
    `ClassificationHead`).
- **Constructors columns:** **Pos**, change, **Team** (`TeamBar` and team name; it wraps and
  is never truncated), **+Pts**, **Points** (Pts at 375px).
- **Change cell:** a chevron up in `text-gain` with the number of places, a chevron down in
  `text-loss`, or a faint "–" for no change. The sr-only text reads "Up 2 places", "Down 1
  place" or "No change". A driver with no earlier standing shows a faint "New".
- **+Pts:** "+25", or a faint "–" for none. Points are whole numbers, with one decimal only for
  a half point.
- **A driver who isn't in the race classification** (still in the standings) looks like every
  other driver: real name and team colour, no tag and nothing muted (Decision 15).
- **Before view:** rows take their pre-weekend order, and Pos and Points show pre-weekend
  values. The change and +Pts cells are hidden (opacity 0, still taking their width so nothing
  shifts). Drivers or teams with no earlier standing go to the bottom with "–" for Pos.
- **After view:** the final order, final values, and the change and +Pts cells shown.

### Empty, partial and failed data

- **Standings:** if OpenF1 has no rows yet for this race in one table, that panel is replaced
  by "Standings for this race aren't available yet." The other table still shows. If neither
  table has rows, the tab shows only the note, with no toggle and no switch.
- **Laps:** if there are no timed laps, "Lap times for this race aren't available yet."
- **OpenF1 failing after retries:** each tab's content sits in its own error boundary.
  - `ResultsErrorBoundary` is generalised with `heading` and `subject` props.
  - It shows "Couldn't load the results." (Classification), "Couldn't load the lap times."
    (Fastest laps) or "Couldn't load the standings." (Championship), followed by "OpenF1 may
    be busy." and **Try again**.
  - The hero, podium and tab bar stay, and the other tabs keep working.
- **Podium:** it gets its own `ResultsErrorBoundary` in the layout (heading "Podium").

## Motion

- **Tab underline:** slides with `INDICATOR_SPRING` (bounce 0.2, visualDuration 0.35).
  - It starts on the click, before navigation, and also runs on Back and Forward.
  - It jumps without animating when the layout is shown again by Activity (coming back to this
    race from another page), or when it first mounts.
  - With reduced motion it always jumps.
- **Hero and podium:** they don't re-animate on a tab switch. They are in the shared layout, so
  their DOM and the CSS `entrance` and `rise-in` animations are not replayed.
- **Tab content:** no transition between tabs; the new page replaces the old in place.
  - The Fastest laps rows use the existing CSS `fade-in` with `ROW_STAGGER` / `MAX_DELAY` from
    `Classification/constants.ts`, the same as Classification.
- **Drivers / Constructors switch (narrow):**
  - The pill slides with `INDICATOR_SPRING`.
  - The newly shown panel fades in (opacity 0 → 1, a 0.15 s ease-out tween). Reduced motion:
    instant.
- **Standings reshuffle** (client, `motion/react`):
  - Each table row is a `motion.tr` with `layout="position"`, so a row moves (transform) from
    its Before slot to its After slot and back when the toggle changes.
  - Use a new `STANDINGS_REORDER_SPRING` in `~/constants/motion`: `{ type: 'spring', bounce:
    0.2, visualDuration: 0.6 }`. It is slower than the tower's so the change can be read.
  - Rows that gained places are raised (`relative z-10`) so they pass over the rows they
    overtake. Rows have the solid `bg-row` background so they don't show through each other.
  - The change and +Pts cells fade in (opacity 0 → 1, plus `y` 4px → 0) with a 0.2 s ease-out
    tween, delayed 0.45 s so they land as the rows settle. Going back to Before, they fade out
    in 0.15 s with no delay.
  - Pos and Points switch their figures immediately; numbers are not animated. Interrupting the
    toggle mid-flight retargets the springs from where the rows are.
- **Autoplay once when the tab opens.** The Championship tab now opens at the top of its own
  page, so autoplay is tied to opening the tab, not to a long scroll. The logic lives in
  `src/hooks/useStandingsAutoplay/`.
  - **What the server sends:** the HTML shows After, so direct loads, no-JS and reduced motion
    all see the final standings.
  - **Arming** happens before paint (`useLayoutEffect`), once per page instance, and only with
    motion allowed:
    - **Client navigation into the tab** (a tab click, Back or Forward): the page mounts on
      the client with no server HTML painted, so it switches to Before before the first paint.
      Nothing flashes.
    - **Hard load of `/championship`** (direct link, reload): the After HTML has already been
      painted. Arm only if the tables' top is below the fold (the `useScrollReveal` rule). If
      the tables are already on screen it stays on After, because flipping painted rows to
      Before would be a visible jump.
    - To tell the two apart, use the hydration check, for example `useSyncExternalStore`
      returning the server snapshot while hydrating.
  - **Firing:** it watches the wrapper around the tables, not one table, so it works for
    whichever panel the narrow switch shows. When the wrapper's top is at least 120px inside
    the viewport (`inView` with a `-120px` bottom margin, once), it waits 0.4 s and switches to
    After.
    - It plays about 0.4 s after opening only if the tables are in view then. Often they aren't:
      the hero and podium push them below the fold on a phone, and on desktop too (at 1440×900
      they start at y=1053), so it plays as the user scrolls to them.
  - **Once per page instance.** Activity keeps the tab's state, so leaving and returning shows
    whatever the user left (After after autoplay) and it doesn't replay. If the tab is left
    while armed (still on Before, not yet fired), it stays armed and fires when shown and in
    view. A fresh instance (after Activity evicts it, after more than 3 routes, or on a reload)
    can play again.
    - Effects re-run when Activity shows the page, so the hook keeps a played or cancelled
      flag in a ref and never re-arms from it.
  - **Interactions:**
    - Any Before / After change by the user before it fires cancels autoplay, and the user's
      choice stands.
    - The Drivers / Constructors switch does **not** cancel it. Switching panels while armed
      just shows the other table in Before, and the reshuffle then plays on whichever panel is
      shown.
  - **Reduced motion:** never arms. Layout moves become instant swaps (`MotionConfig
    reducedMotion="user"`), the cell fades use `INSTANT`, and the toggle and switch still work
    and swap instantly.
  - The CSS `fade-in` already drops its motion under `prefers-reduced-motion`.

## Data and rendering

### OpenF1 endpoints (checked against the live API)

**`championship_drivers?meeting_key=<prev>&meeting_key=<this>`** (beta). One request; OpenF1
ORs repeated keys.

- Each row has `meeting_key, session_key, driver_number, position_start, position_current,
  points_start, points_current`. About 23 rows per points session.
- On a sprint weekend this meeting has rows for both the sprint session and the race session
  (checked: São Paulo 2024 meeting 1249 returns sessions 9635 and 9636).
- `position_start` is `null` in 2023 round 1 (and `points_start` is 0). Positions may be `null`,
  so they are `nullish` in the schema.
- It lists drivers who didn't race (São Paulo 2024 race: #2, #3, #20).

**`championship_teams?meeting_key=<prev>&meeting_key=<this>`** (beta). One request.

- Same as above with `team_name` instead of `driver_number`. Team names match the `drivers`
  endpoint's `team_name` (for example "Haas F1 Team", "Racing Bulls"), which is where the team
  colour comes from.

**How before and after are worked out**

- **After** is the race session's `position_current` / `points_current`.
- **Before** is the previous meeting's race-session `position_current` / `points_current`, from
  the same request. This is exact for sprint weekends (the race session's own `*_start` already
  includes the sprint), and it covers 2023's missing `position_start`.
- Fallbacks when the previous meeting has no rows: this meeting's earliest session's
  `position_start` / `points_start`. Failing that (round 1), there is no comparison.
- `includesSprint` is true when this meeting's rows include a session other than the race.
- The previous meeting is the previous non-cancelled race in `getSeason(year)`, by round.
- This is the whole-weekend comparison the user chose (Decision 2). The race-only alternative
  is not built.

**`laps?session_key=<race>`** (one request, about 1,200 rows; never `location` or `car_data`).

- The schema gains `duration_sector_1/2/3` (nullable numbers) as `sectors: [s1, s2, s3]`.
- `i1_speed`, `i2_speed`, `st_speed` and `segments_*` stay dropped.

**`stints?session_key=<race>`** (one request).

- The schema gains `tyre_age_at_start` (nullish) as `tyreAgeAtStart`.
- Tyre age on lap n is `tyreAgeAtStart + (n − lapStart)`. The stint is the one with `lapStart ≤
  n ≤ (lapEnd ?? ∞)`.

**Absent drivers only:**
`drivers?driver_number=<a>&driver_number=<b>&meeting_key>=<season's first meeting>&meeting_key<=<this meeting>`.

- One request, about 85 rows per driver. Take each driver's latest row: the greatest
  `meeting_key`, then the greatest `session_key` within it. Session keys alone aren't in date
  order (2024 meeting 1233's sessions are 9663–9673, above later meetings' keys).
- The range includes this meeting, so a driver who drove only the sprint is named from this
  weekend's entry. In round 1 the range is just this meeting.
- Checked: São Paulo 2024's absent drivers (Sargeant, Ricciardo, Magnussen) appear in **no**
  session of that weekend (`drivers?meeting_key=1249&driver_number=…` returns "No results"). So
  the weekend-only lookup would not find them; the season range does (253 rows for all three).
- The request is only made when at least one standings driver is missing from the race's
  classification.

**Driver names for drivers who raced:** reuse `getRaceResult(sessionKey)` (cached `max`; the
podium in the layout already loads it). Its `ClassificationRow`s carry code, name, surname, team and colour. No extra
request.

**Cost per finished race, once and then cached for good, and only when its tab is opened:**

- Fastest laps: 2 requests (`laps`, `stints`).
- Championship: 2 requests (the two standings), plus 1 only when a standings driver didn't race.
- That is one more than the earlier estimate, because the tyre needs `stints`.
- All of them go through `openf1Fetch`'s shared throttle (30 a minute).

### New `src/lib/openf1` pieces

- Schemas `championship_drivers` and `championship_teams` in `ENDPOINT_SCHEMAS`, with types
  `DriverStanding` and `TeamStanding`, exported from the barrel. Positions and points are
  `nullish`.
- Getters, `server-only`:
  - `getDriverStandings({ meetingKey })`
  - `getTeamStandings({ meetingKey })` (`meetingKey: Keys`)
  - `getDrivers` widened to `{ sessionKey } | { driverNumber, meetingKey: Comparison }`, so it
    can't be called with no filter.
- Fixtures `championship_drivers.json` and `championship_teams.json`, from meetings 1248 and
  1249 (Mexico City and São Paulo 2024; sprint and absent drivers). Add the new lap and stint
  fields to the existing fixtures if they're missing.

### New types (`src/lib/season/types.ts`, client-safe)

```ts
interface StandingChange {
  position: number | null;          // after (null only if OpenF1 has none)
  previousPosition: number | null;  // null: no earlier standing
  points: number;
  previousPoints: number | null;
  pointsGained: number;
}
interface DriverStandingRow extends StandingChange {
  driverNumber: number; code: string; name: string; surname: string;
  team: string; teamColour: string;
}
interface TeamStandingRow extends StandingChange { team: string; teamColour: string }
interface RaceStandings {
  round: number; previousRound: number | null; includesSprint: boolean;
  drivers: DriverStandingRow[] | null;   // null: no rows for this race yet
  teams: TeamStandingRow[] | null;
}
interface FastestLapRow {
  rank: number | null; driverNumber: number; code: string; name: string; surname: string;
  teamColour: string; lapNumber: number | null; time: number | null; gap: number | null;
  sectors: [number | null, number | null, number | null];
  compound: TyreCompound | null; tyreAge: number | null;
  isFastestLap: boolean; fastestSectors: [boolean, boolean, boolean];
}
```

### Pure helpers (tested)

- `src/lib/data/buildStandings.ts`: `buildDriverStandings({ rows, raceSessionKey,
  previousRows, classification, absentDrivers })` and `buildTeamStandings(...)`. They pick
  before and after as above, sort by after position, fill names (classification, then the
  absent-driver lookup, then `Car 2` / `FALLBACK_TEAM_COLOUR`), and compute changes.
- `src/lib/data/buildFastestLaps.ts`: `buildFastestLaps({ laps, stints, classification })`.
  - Each driver's quickest timed lap (any timed lap counts, including pit out-laps; they are
    never the quickest in practice). Rank, gap, tyre, and the purple flags.
  - Every classified driver gets a row.
  - This is deliberately separate from `assembleTimeline`'s private `bestLaps`, which needs a
    start time and skips out-laps for the outline. That file is not touched.
- `src/lib/season/resultTime.ts` gains:
  - `formatLapTime(seconds)`: `86.725 → "1:26.725"`, `58.1 → "58.100"`.
  - `formatSector(seconds)`: `"18.085"`.
  - `formatPoints(points)`: `25 → "25"`, `0.5 → "0.5"`.
  - `formatLapGap(seconds)`: `"+0.412"`.
  - `standingChange(row)`: returns `{ kind: 'up' | 'down' | 'same' | 'new', places }`.

### Cached loaders (`src/lib/data`, `server-only`)

**`getRaceStandings({ year, sessionKey })`** in `raceStandings.ts`:

- `'use cache'`, `cacheTag(\`race-${sessionKey}\`)`.
- Finds the race, the previous race and the first meeting key in `getSeason(year)`.
- `Promise.all` of the two standings requests and `getRaceResult(sessionKey)`.
- Then the absent-driver lookup, only when needed.
- `cacheLife('max')` when both tables have rows for this race session and every name resolved
  (or definitively wasn't found). Otherwise `cacheLife('hours')`, so it is rechecked: rows
  missing, or the absent-driver lookup threw (caught; fallback names are used for now).
- OpenF1 failures on the standings requests throw, so nothing is cached and the boundary shows
  **Try again**.

**`getFastestLaps(sessionKey)`** in `fastestLaps.ts`:

- `'use cache'`, tag `race-${sessionKey}`.
- `Promise.all` of `getLaps`, `getStints` and `getRaceResult`.
- `cacheLife('max')`, or `'hours'` when there are no timed laps.

The latest race (status `finished`, 3 hours or more after `date_end`) goes through the same
path. If the beta standings lag behind, it shows the note and rechecks hourly, then locks to
`max` once the rows arrive.

### Routes and files

The race page splits into a route group so the replay keeps its own tree:

```
src/app/races/[year]/[slug]/
  error.tsx                     unchanged: the race itself failed (covers every page below)
  (result)/
    layout.tsx                  NEW: hero, podium, tab bar, {children}; generateStaticParams
    page.tsx                    MOVED from [slug]/page.tsx: Classification tab
    fastest-laps/page.tsx       NEW: Fastest laps tab
    championship/page.tsx       NEW: Championship tab
  replay/page.tsx               unchanged, outside (result): no tabs
```

A route group adds no URL segment, so the URLs stay `/races/[year]/[slug]`,
`.../fastest-laps` and `.../championship`. `ROUTES` gains `raceFastestLaps(year, slug)` and
`raceChampionship(year, slug)`.

### `(result)/layout.tsx`

- **Static shell:**
  - The page container.
  - `RaceHeroSkeleton` and `PodiumSkeleton`.
  - A `RaceTabsSkeleton`: the same bar with the three labels as plain text and no underline,
    so the bar doesn't shift when it streams in.
  - `{children}`, each tab page with its own shell.
- **Streams** (each component awaits `params` → `raceFrom` inside its own `<Suspense>`, as
  today):
  - `Hero`.
  - `RacePodium`, wrapped in `ResultsErrorBoundary heading="Podium"`; finished races only.
  - `RaceTabs`: finished races only, else `null`. It is a server wrapper that builds the three
    hrefs and renders the client `RaceTabNav`.
- **`RaceTabNav`:**
  - It reads the current tab with `useSelectedLayoutSegment()`: `null` for Classification,
    `'fastest-laps'`, or `'championship'`.
  - It is inside the `RaceTabs` Suspense boundary anyway. Next's docs note this hook suspends
    in prerender for params that `generateStaticParams` doesn't list.
- **`generateStaticParams`** moves here from the page, unchanged: the latest race only. Every
  page below inherits it, so the latest race's three tabs are prerendered at the build. That
  is 4 or 5 more OpenF1 requests in the build. Every other race's tab is ISR on its first
  visit.
- **No `generateMetadata`:** each page has its own.
- **Not hidden on tab switches:** layouts aren't re-rendered on navigation between their pages,
  so the hero and podium keep their DOM. Activity only hides it when leaving this race
  altogether.

### Tab pages

- Each page sets `export const instant = true`.
- Each page awaits `params` → `raceFrom` → finished check → its loader, inside a `<Suspense>`
  with its tab's skeleton and inside its own `ResultsErrorBoundary`:
  - `page.tsx`: `ClassificationSkeleton` → `Classification` (`getRaceResult`, unchanged).
  - `fastest-laps/page.tsx`: `FastestLapsSkeleton` → `FastestLaps` (`getFastestLaps`).
  - `championship/page.tsx`: `ChampionshipSkeleton` → `StandingsTables`
    (`getRaceStandings`).
- **Not finished:** the Classification page renders nothing, as today. Fastest laps and
  Championship call `redirect(ROUTES.race(year, slug))` (Decision 9). Unknown races
  `notFound()`, as today.
- **Skeletons** match the final layout at every width, with shared heads like
  `ClassificationHead`:
  - `FastestLapsSkeleton`: 20 rows.
  - `ChampionshipSkeleton`:
    - The controls row.
    - At < 1024px, the switch and one panel of 22 rows.
    - At ≥ 1024px, two panels of 22 and 11 rows.
- **Data only when opened.** Next.js answers any prefetch of a page the build didn't render by
  rendering it in the background (the ISR upgrade), a default `<Link>`'s App Shell prefetch
  included, and that render fetches the tab's data. So:
  - The latest race, whose tabs are built ahead, has default tab links: their pages are already
    rendered, so a switch shows the content at once.
  - On every other race, the Fastest laps and Championship links are `prefetch={false}`, and so
    is the tab on screen (a prefetch of itself answers 404 until it's rendered). Classification
    keeps the default from the other tabs: its data is already loaded, for the podium.
  - Their skeletons still show on the click: the tab bar prefetches the same two routes' App
    Shells from the latest race's tabs (`useAppShellPrefetch`), after each tab change and when a
    pointer or focus arrives. This relies on Next.js sharing a route's shell between its URLs.
  - A tab's OpenF1 requests run only when it is opened: the brief skeleton on a first switch that
    the user accepted. Opening it renders and caches that URL for later visitors.
  - Don't use `prefetch={true}`.
  - A race that finishes after the last deploy becomes the latest without its tabs being built:
    its first visit renders them, once.
- **Activity:** visited tab pages stay alive but hidden (up to 3 routes).
  - New components use `useId` for any `id` / `aria-labelledby`, because hidden pages stay in
    the DOM and fixed ids would collide.
  - `SegmentedControl` already uses `useId` for its radio names.
- **Metadata** (`generateMetadata` per page, through the root title template; Decision
  12):
  - **Classification:**
    - Title `{name} {year}` (unchanged).
    - Description "Results of the {year} {name}, its fastest laps and the championship after
      it, and its replay as live timing."
  - **Fastest laps:**
    - Title `Fastest laps: {name} {year}`.
    - Description "Every driver's fastest lap in the {year} {name}: lap time, sectors, the lap
      it was set on and the tyre."
  - **Championship:**
    - Title `Championship after the {name} {year}`.
    - Description "Drivers' and constructors' standings after the {year} {name}: points gained
      and places up or down."
  - Unknown races: `{}`, as today.
  - Not-finished races: the Classification page keeps its title and description, as today.
    Fastest laps and Championship return `{}`, since they redirect.
- **Client components:**
  - `TabNav` and `RaceTabNav`.
  - `StandingsTables`: the toggle and switch state, `useStandingsAutoplay`, and the `motion.tr`
    rows. It receives the small processed `RaceStandings` (about 35 rows).
  - Everything else, including `FastestLaps`, is a Server Component.
- **No route handlers, no TanStack Query.**

### Components

- **`ui/TabNav`** (client, extracted from `SeasonTabs`):
  - Props: `aria-label`, `tabs: { key, href, label }[]`, `active` (key) and `tabClassName` (the
    equal tab width, which the underline copies).
  - It keeps `SeasonTabs`' behaviour:
    - `aria-current="page"`.
    - The underline moves on click, before navigation, and ignores clicks that open elsewhere.
    - It jumps when shown again by Activity, and the clicked state is reset on hide.
    - Sideways scroll if the row overflows.
  - It also animates when `active` changes while visible, which covers Back and Forward in a
    shared layout.
  - `SeasonTabs` becomes a thin wrapper (`tabClassName="w-21"`). Its tests must pass unchanged.
- **`race/RaceTabNav`** (client): uses `useSelectedLayoutSegment`, with
  `tabClassName="flex-1 sm:w-44 sm:flex-none"`, plus **`RaceTabs`** (server) and
  **`RaceTabsSkeleton`**.
- **Fastest laps:** `race/FastestLaps`, `FastestLapsHead` and `FastestLapsSkeleton`.
- **Championship:**
  - `race/StandingsTables` (client): the controls, the switch, two `StandingsTable`s and
    `StandingsChange`.
  - `StandingsHead` and `ChampionshipSkeleton`.
- **`TyreBadge` moves** from `components/replay/TyreBadge` to `components/ui/TyreBadge` (it
  isn't in the replay barrel). Its prop type stays `~/lib/replay`'s `TyreCompound`, and
  `TowerRow.tsx`'s import changes to `~/components/ui`. This is an import-path change only.
- **`ResultsErrorBoundary`** gains optional `heading` and `subject` props (defaults "Results",
  "the results").
- **`Classification` and `ClassificationSkeleton`:** their `h2` becomes `sr-only`, and the
  hard-coded `id="classification"` becomes a `useId`.
- **Tokens:** `--color-fastest: #b57bff` in `tokens.css` (about 6:1 on `bg`; check it), with the
  comment "fastest lap / sector".

## Stages

Server stages first. Fastest laps come before standings, in tab order.

1. **OpenF1 schemas and getters** (server):
   - The championship schemas and getters, and the widened `getDrivers`.
   - Lap sectors and stint tyre age added to the schemas.
   - Fixtures and schema tests.
   - The replay is unchanged: the existing `build`, `encode` and `assembleTimeline` tests pass
     untouched, and the timeline version is not bumped.
   - Files: `src/lib/openf1/schemas.ts`, `getters.ts`, `index.ts`, `fixtures/*`,
     `schemas.test.ts`.
2. **Fastest laps builder and loader** (server):
   - `buildFastestLaps.ts` with tests covering: ties, null sectors, no timed lap, the stint
     boundary lap, `lapEnd` null, unknown compound, and tyre age.
   - The `getFastestLaps` loader.
   - `formatLapTime`, `formatSector` and `formatLapGap` with tests.
   - Files: `src/lib/data/buildFastestLaps.ts(+test)`, `fastestLaps.ts`, `index.ts`,
     `src/lib/season/types.ts`, `resultTime.ts(+test)`.
3. **Standings builder and loader** (server):
   - `buildStandings.ts` with tests covering:
     - a normal round (2025 Abu Dhabi);
     - a sprint weekend (São Paulo 2024, before = Mexico City's race `*_current`);
     - absent drivers;
     - round 1 2023 (null `position_start`);
     - the previous meeting missing;
     - one table missing;
     - a new driver.
   - The `getRaceStandings` loader, and `formatPoints` / `standingChange` with tests.
   - Files: `src/lib/data/buildStandings.ts(+test)`, `raceStandings.ts`, `index.ts`,
     `src/lib/season/types.ts`, `resultTime.ts(+test)`.
4. **Race page tabs and routing** (app):
   - **Routes:** the `(result)` route group, `layout.tsx` (hero, podium with its boundary, tab
     bar, `generateStaticParams`), the moved Classification `page.tsx`, and `ROUTES` additions.
   - **Tab components:** `TabNav` extracted from `SeasonTabs`, plus `RaceTabs`, `RaceTabNav`
     and `RaceTabsSkeleton`. The sticky bar and `scroll-mt`.
   - **The two new tab routes:** metadata for all three, and the redirect for races that
     aren't finished. Until stages 5 and 6 they render only their skeletons.
   - **Boundary:** `ResultsErrorBoundary` gains `heading` and `subject`.
   - **Classification:** its heading becomes `sr-only` and its id comes from `useId`.
   - **Tests:**
     - `TabNav` (season behaviour unchanged, race segment, Back and Forward).
     - The routes render under the layout, and `/replay` has no tab bar.
5. **Fastest laps tab** (app):
   - `FastestLaps`, `FastestLapsHead` and `FastestLapsSkeleton`, and the `--color-fastest`
     token.
   - Move `TyreBadge` to `ui`.
   - Wire `fastest-laps/page.tsx` to `getFastestLaps`.
   - Component tests.
6. **Championship tab, static** (app):
   - `StandingsTables` with the After view and the Drivers / Constructors switch (CSS panels,
     state, and the panel fade).
   - `StandingsHead`, `ChampionshipSkeleton`, the change cell, and the empty and partial notes.
   - Wire `championship/page.tsx` to `getRaceStandings`.
   - Component tests.
7. **Championship motion** (app):
   - The Before / After toggle, `motion.tr` layout rows, `STANDINGS_REORDER_SPRING` and the
     cell fades.
   - `useStandingsAutoplay`: client navigation versus hard load, the wrapper watch, the
     once-per-instance flag surviving Activity, cancelling on toggle, and the switch not
     cancelling.
   - Reduced motion.
   - Hook and toggle tests.

## Acceptance criteria

- **AC1** A finished race's page shows the hero, podium, then a tab bar with Classification,
  Fastest laps and Championship. `/races/[year]/[slug]` opens Classification (the same table
  as before). `.../fastest-laps` and `.../championship` open those tabs directly, with the
  right tab marked `aria-current="page"`.
- **AC2** Switching tabs changes the URL, adds a history entry, and keeps the hero and podium
  in place: no reflow, no replayed entrance, and no change to the scroll position when the
  tab bar is in view. Back and Forward go between tabs and move the underline. A tab you come
  back to keeps its state (toggle, switch).
- **AC3** When scrolled down a long table, the tab bar stays stuck at the top. Choosing a tab
  shows the new tab's content starting just under the bar.
- **AC4** Each tab has its own `<title>` and description (as in Data and rendering).
- **AC5** Opening the race page makes no laps, stints or championship requests. The first open
  of Fastest laps makes only `laps` and `stints`. The first open of Championship makes only
  the two standings requests, plus `drivers` when someone didn't race. Check the server log or
  a mocked-fetch test. A repeat visit makes none.
- **AC6** Upcoming and pending races show the hero only (no podium, no tab bar). Their
  `/fastest-laps` and `/championship` URLs redirect to the race page. Unknown races 404.
- **AC7** `/races/[year]/[slug]/replay` has no tab bar and is otherwise unchanged. The replay
  timeline output is identical (existing tests untouched and passing), and `TyreBadge` in the
  tower looks the same.
- **AC8** The season page's tabs look and behave as before (their tests pass unchanged).
- **AC9** The Fastest laps tab lists every classified driver, ranked by their quickest lap.
  - Each row shows Lap, Time (m:ss.sss), Gap, S1–S3, and the tyre badge and age, all matching
    OpenF1 `laps` and `stints` for that lap.
  - The fastest lap and the quickest sector values are purple, with sr-only text.
- **AC10** On the Championship tab, the "Drivers" and "Constructors" after-race positions and
  points match OpenF1's `position_current` / `points_current` for the race session.
  - Changes compare with the previous round's race.
  - For São Paulo 2024, Gasly shows up 4 (P16 → P12) and +17 (9 → 26), and the line reads
    "… · includes the sprint".
- **AC11** Every standings driver has a real name. For São Paulo 2024, Sargeant, Ricciardo and
  Magnussen show their names and last team colour, in rows like every other driver's.
- **AC12** 2023 Bahrain (round 1) shows the standings with no Before / After toggle and no
  change or +Pts columns, and the line reads "After round 1".
- **AC13** At ≥ 1024px Drivers and Constructors are side by side with no switch. Below 1024px a
  Drivers / Constructors switch shows one table at a time, Drivers first. Both controls work by
  mouse and keyboard (arrow keys, visible focus ring).
- **AC14** Before shows the previous order, positions and points, and hides the change and +Pts
  cells without moving any column. The captions change with it.
- **AC15** With motion on:
  - Switching Before / After slides the rows with a spring, and gainers pass over the others.
  - Opening the Championship tab from another tab plays Before → After once, about 0.4 s
    after the tables are in view, with no flash of After first.
  - A hard load with the tables on screen doesn't move. A hard load at 375px with the tables
    below the fold plays when they are scrolled to.
  - Leaving the tab and coming back doesn't replay.
  - Touching Before / After first cancels autoplay. Using the Drivers / Constructors switch
    doesn't.
- **AC16** With reduced motion, nothing slides or autoplays, the tab opens on After, and the
  underline, toggle and switch change instantly.
- **AC17** At 375px:
  - The three tabs fit on one line with no sideways scroll on the page.
  - Championship shows the full-width switch, then the line and the Before / After toggle.
  - Fastest laps shows sectors and the lap number as second lines.
  - Team names wrap rather than truncate.
- **AC18** If a tab's data fails or is missing, only that tab's content shows its note or
  **Try again**. The hero, podium, tab bar and other tabs keep working.
- **AC19** The tab bar and each tab's skeleton match the final layout: no layout shift as they
  stream in (desktop and 375px).
- **AC20** `npm run typecheck`, `lint`, `format:check`, `npx vitest run` and `npm run build`
  pass. The build output shows the latest race's three tab routes prerendered.

## QA notes

- **Navigation:**
  - Tab clicks, Back and Forward across all three tabs.
  - Cmd or Ctrl+click and middle-click open a new tab without moving the underline.
  - Rapid tab clicks while a skeleton is showing.
  - Leave the race from a tab (to the replay, the season, another race) and come back: the
    underline is under the right tab at once, with no slide.
  - Visit more than 3 routes so Activity evicts a tab, then return: it renders fresh and
    autoplay may play again.
- **Scroll:**
  - With the tab bar in view, nothing jumps.
  - Scrolled deep in Championship at 375px, switch to Classification: the content starts
    under the stuck bar, not hidden behind it.
  - Back restores the previous scroll.
- **Direct loads** of each tab URL, for the latest race (prerendered) and an old race (ISR
  first visit: the skeleton, then content). Reload on each tab.
- **Races that aren't finished:** the current season's next race, and its `/championship` URL
  (redirect). A cancelled race slug (404).
- **Sprint weekends:** São Paulo 2024 (/races/2024/sao-paulo) and Qatar 2026. For Qatar 2026,
  OpenF1 currently returns only race-session rows for meeting 1301, so there is no "includes
  the sprint" line, but the numbers are still right.
- **Absent drivers:** São Paulo 2024 (Sargeant, Ricciardo, Magnussen) have real names and
  team colours, in rows like any other. Stand-ins racing (Bearman, Colapinto) appear as "New"
  if it's their first standing.
- **Ties** on points (several drivers on 0): the order must be stable between Before and After.
- **Cancelled rounds** (2023 Imola): the next round compares with the round before the
  cancelled one.
- **Latest race** just after it turns `finished`: the note shows if the standings rows aren't
  there yet, and it fills in within the hour.
- **Laps:**
  - A driver out on lap 1 (no timed lap).
  - Sector nulls on lap 1.
  - A lap set on the last lap of a stint.
  - Intermediate and wet tyres (2024 São Paulo).
  - Tyre age 0 shows "New".
- **Championship controls:**
  - Spam the toggle mid-animation.
  - Use the switch while armed and mid-reshuffle.
  - Resize across 1024px with Constructors selected.
  - Leave the tab while armed, then come back.
- **Screen reader:**
  - The tab nav name and `aria-current`.
  - The hidden `h2`s and captions.
  - The change cell's text and the purple sr-only text.
  - The radios of both segmented controls, which must be separate groups.
  - The route announcer on tab switch.
- **Long names at 375px:** "Kimi Antonelli", "Haas F1 Team", "Red Bull Racing", "Racing
  Bulls". Also check the tab label "Classification" at 375px.
- **Keyboard:** Tab reaches the three tab links, then the Championship controls. Nothing else
  in the new content is focusable.

## Screenshots

Motion "off" means the shots tool's reduced motion (final state). The shots tool has no scroll
step: "scroll to X" means `{ "hover": "<selector>" }`, which scrolls it into view.

| Shot | Route | Viewport | Motion | Steps |
| ---- | ----- | -------- | ------ | ----- |
| classification-tab-desktop | /races/2024/sao-paulo | desktop | off | full page |
| classification-tab-mobile | /races/2024/sao-paulo | mobile | off | full page |
| fastest-laps-desktop | /races/2025/abu-dhabi/fastest-laps | desktop | off | full page |
| fastest-laps-mobile | /races/2025/abu-dhabi/fastest-laps | mobile | off | full page |
| championship-after-desktop | /races/2024/sao-paulo/championship | desktop | off | full page |
| championship-before-desktop | /races/2024/sao-paulo/championship | desktop | off | click `role=radio[name='Before']` |
| championship-mid-reshuffle-desktop | /races/2024/sao-paulo | desktop | on | click `role=link[name='Championship']`, wait 700 ms (rows mid-flight) |
| championship-drivers-mobile | /races/2024/sao-paulo/championship | mobile | off | full page |
| championship-constructors-mobile | /races/2024/sao-paulo/championship | mobile | off | click `role=radio[name='Constructors']` |
| championship-before-mobile | /races/2024/sao-paulo/championship | mobile | off | click `role=radio[name='Before']` |
| championship-round1-desktop | /races/2023/bahrain/championship | desktop | off | full page (no toggle) |
| sticky-tabs-mobile | /races/2024/sao-paulo/championship | mobile | off | scroll to `text=Lawson`, viewport shot (bar stuck on top) |
| pending-race-desktop | the next unfinished race of the current season | desktop | off | full page (no podium, no tabs) |
| replay-unchanged-desktop | /races/2025/abu-dhabi/replay | desktop | off | wait for `role=button[name='Play']` (no tab bar) |

## Open questions

None open. Questions 9 to 13 were answered on 2026-12-04 (see Decisions 9 to 13).

## Decisions

All answered by the user on 2026-12-04.

1. **Section order:** superseded by Decision 7. Classification, Fastest laps and Championship
   are now tabs, in that order.
2. **Sprint weekends:** compare with before the whole weekend (previous round's race → this
   race), with "· includes the sprint" in the comparison line.
3. **Motion:** a Before / After toggle plus a one-time autoplay. No autoplay with reduced motion.
   The trigger is now opening the tab (see Motion).
4. **Copy, as written:**
   - "Championship" and "Fastest laps"; "Drivers" / "Constructors"; "Before" / "After".
   - "After round 21 · changes since round 20 · includes the sprint".
   - "Didn't race" (dropped: Decision 15).
   - "Standings for this race aren't available yet." / "Lap times for this race aren't
     available yet."
5. **Purple:** yes, the `--color-fastest` token (#b57bff), used only for the fastest lap and
   the fastest sector values.
6. **Absent-driver names:** one extra request to the season's earlier sessions, made only when
   a standings driver isn't in the race's driver list.
7. **Race page layout:**
   - The hero and podium stay on top, with tabs underneath: Classification (default), Fastest
     laps, Championship.
   - Each tab has its own URL (`/races/[year]/[slug]`, `.../fastest-laps`,
     `.../championship`), with a sliding underline like the season tabs.
   - Each tab is linkable and Back works. A tab's OpenF1 data is fetched only when it is
     opened, and a brief skeleton on the first switch is accepted.
8. **Championship tab:** drivers and constructors side by side on wide screens. Narrow screens
   get a Drivers / Constructors switch showing one at a time.
9. **Early visits:** a direct visit to `/fastest-laps` or `/championship` for a race that isn't
   finished redirects to the race page.
10. **Tab bar:** sticky. It uses `scroll-mt` on the tab panel so the content starts under the
    stuck bar.
11. **Headings:** the tab panels' `h2`s are visually hidden (kept for screen readers). The
    Podium heading stays visible.
12. **Copy, as written:**
    - Tab labels "Classification", "Fastest laps", "Championship"; nav name "Race results".
    - Switch "Drivers" / "Constructors" (`aria-label` "Championship table").
    - Error lines "Couldn't load the lap times." / "Couldn't load the standings.", each
      followed by "OpenF1 may be busy."
    - The per-tab titles and descriptions under Metadata.
13. **Autoplay:** once per visit (per page instance). Coming back to the tab doesn't replay it;
    the toggle replays on demand.
14. **Absent-driver tag:** "Not in the race" (replaces "Didn't race" in Decision 4), because a
    driver who raced only the sprint did race that weekend. Superseded by Decision 15.
15. **No absent-driver tag:** a driver in the standings who isn't in the race classification
    gets no tag and no muted styling; the row looks like any other, with the real name and team
    colour. Supersedes Decision 14 and the "Didn't race" copy in Decision 4.
