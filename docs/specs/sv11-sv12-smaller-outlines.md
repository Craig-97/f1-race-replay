# Smaller outlines in the landing excerpt and the calendar (SV-11, SV-12)

Status: Built
Branch: `chore/sv11-sv12-smaller-outlines`

## Why

The landing page and every calendar ship the same track geometry several times over. The opening
lap excerpt carries the replay's 5 m outline points and the race's classification, which the
preview never needs. Each calendar card writes its circuit's path into the HTML four times. Cutting
both makes `/` and `/races/<year>` lighter, with no visible change.

## Scope

In:

- SV-11: the excerpt sends every fourth outline point, rounded to whole viewBox units (a 20 m
  step), and keeps only the classification rows that the preview's tower can read.
- SV-12: `CircuitOutline` defines its path once per drawing (`<defs>`) and draws the track bed,
  the line and the hover tint with `<use>`. The hover dot's `offset-path` is set only after
  hydration, so it isn't written into the server HTML.

Out (not this time):

- A page-wide sprite shared between outlines (see Decisions).
- The full replay timeline: it keeps its 5 m points.
- The copy of each outline in the RSC flight data. A client component's props are always
  serialized, so one copy has to stay.

## How it works

Nothing visible changes. The landing hero preview (`ReplayPreview` in `LiveRaceHero`) places the
cars on a coarser outline. The worst error against the 5 m outline is 1.8 viewBox units (about 1 px
at the preview's size) and the mean is 0.3. Calendar cards, the latest race hero, the race hero and
the replay loader draw exactly as before, including the draw-in, the hover tint, the lapping dot
and the card-to-race morph.

## Motion

Unchanged. The line's `pathLength` draw now runs on a `<use>` element. Motion writes `pathLength`,
`stroke-dasharray` and `stroke-dashoffset` as attributes on the `<use>`. The dash attributes are
inherited by the referenced path, and that path carries `pathLength="1"`, so the dashes are
measured in the same 0-to-1 units as before. `vector-effect` isn't inherited, so it sits on the
defined path. With reduced motion the outline is drawn at once, as it is today, and the dot never
shows.

## Data and rendering

- No OpenF1 change. `getOpeningLap` ('use cache: remote', `cacheLife` max or hours) keeps its key
  and lifetime. Excerpts already in the cache stay valid: they carry the old 5 m points, which the
  client still reads.
- `TrackShape.step` widens from `5` to `number`. `pointAt` already reads the step from the
  payload. `REPLAY_VERSION` stays at 4 because the shape is the same and only the excerpt's values
  change.
- Routes keep their rendering: `/` is static, ISR 1h. `/races/[year]` is static or partial
  prerender, 1d. Race pages and the replay page are unchanged.

## Stages

1. **Thin the excerpt** (server): `src/lib/replay/excerpt.ts`, `src/lib/track/types.ts`, tests in
   `src/lib/replay/excerpt.test.ts`.
2. **One path per outline** (app): `src/components/ui/CircuitOutline/CircuitOutline.tsx` and its
   test.

## Acceptance criteria

- **AC1** The excerpt's `track.points` holds every fourth point of the timeline's outline, starting
  with the first (the timing line), rounded to whole units, and `track.step` is 20. Every other
  `track` field is unchanged.
- **AC2** `pointAt` on the excerpt's track stays within 2 viewBox units of `pointAt` on the full
  track all the way round the lap, including the closing segment.
- **AC3** The excerpt's `classification` keeps only the cars whose progress series ends inside the
  window (retirements on the opening lap), with their status. The tower in the preview shows the
  same status for every car at every second as it did with the full classification.
- **AC4** The excerpt is at least 9 KB smaller raw and 3.5 KB smaller gzipped, measured on `/`'s
  prerender.
- **AC5** A `CircuitOutline` renders its path's `d` exactly once, in a `<defs>` `<path>` with
  `pathLength="1"`. The bed, the line and the hover tint are `<use>` elements pointing at it, with
  an id that is unique on the page.
- **AC6** The server HTML holds no `offset-path`. After hydration the hover dot has
  `offset-path: path('<the outline>')`, and it laps the circuit on hover as before.
- **AC7** The line draws in (0 to 1) on cards, the heroes and the replay loader. A morph arrival
  still shows the outline at once, and the start tick fades in as the line closes.
- **AC8** The 2026 calendar's prerendered HTML has one `d` per outline (25 or 26, down from 74),
  and is at least 80 KB smaller raw.

## QA notes

- A season with two races on the same layout (2020: Austria twice, Silverstone twice). Each card
  has its own ids, so nothing clashes.
- `/` renders the latest race twice (the hero and its card): two outlines with different ids.
- An excerpt where no car has a lap 2 start, and one where a car retires inside the window.
- Hover and keyboard focus on a card: the tint fades in and the dot laps, with and without
  reduced motion.
- The card-to-race morph (cards to the race page; going back never morphs, by design).

## Screenshots

| Shot                     | Route                   | Viewport | Motion  | Steps                        |
| ------------------------ | ----------------------- | -------- | ------- | ---------------------------- |
| home-hero-desktop        | `/`                     | desktop  | on      | wait for the preview to play |
| home-hero-mobile         | `/`                     | mobile   | on      | wait for the preview to play |
| calendar-drawn-desktop   | `/races/2026`           | desktop  | on      | wait for the cards to draw   |
| calendar-drawn-mobile    | `/races/2026`           | mobile   | on      | wait for the cards to draw   |
| calendar-hover-desktop   | `/races/2026`           | desktop  | on      | hover a card mid-lap         |
| calendar-focus-desktop   | `/races/2026`           | desktop  | on      | tab to a card                |
| calendar-reduced-desktop | `/races/2026`           | desktop  | reduced | cards drawn at once          |
| calendar-reduced-mobile  | `/races/2026`           | mobile   | reduced | cards drawn at once          |
| race-hero-desktop        | `/races/2026/abu-dhabi` | desktop  | on      | wait for the outline to draw |
| race-hero-mobile         | `/races/2026/abu-dhabi` | mobile   | on      | wait for the outline to draw |

## Open questions

None.

## Decisions

- 2026-12-17: **Every fourth point, rounded.** This was measured on the real excerpt (Abu Dhabi,
  1,043 points). The options were every 3rd (1.4 units off at most, 1.2 KB gz), every 4th rounded
  (1.8 units, 0.9 KB gz) and every 6th (2.7 units). Every 4th is about 1 px at the preview's size,
  well inside a car marker. A proper simplification (RDP) would make the points uneven, and
  `pointAt` relies on a fixed step, so uniform thinning keeps the client unchanged.
- 2026-12-17: **Keep the classification rows of opening-lap retirements, not none.** `towerAt`
  reads a car's finish status to label a car whose series has ended: 'dsq' shows DSQ and anything
  else shows out. Keeping just those rows (usually none) keeps the preview exact for a few bytes.
- 2026-12-17: **`<defs>` + `<use>` inside each outline, not a page-wide sprite.** On the 2026
  calendar the repeats are inside each card: three `d`s plus an `offset-path` per outline, for 25
  layouts. Only `/`'s hero repeats a card's layout. A sprite would tie every page that draws an
  outline to a sprite rendered elsewhere, and it would still need the outline in each card's props
  for the dot's `offset-path`. Ids come from `useId`, so different layouts never collide.
  `<use>` keeps the `pathLength` draw working, because the defined path has `pathLength="1"` and
  the dash attributes are inherited.
- 2026-12-17: **The dot's `offset-path` is set after hydration.** CSS `offset-path: url(#id)`
  isn't supported widely enough. The dot only moves on hover, which needs hydration anyway, so
  writing `path('…')` from the client costs nothing visible.
- 2026-12-17: **Tight corners are accepted.** QA found that a synthetic square 90° corner can sit 2 to
  7 units off with a 20 m step. Real outlines are smoothed before thinning (Abu Dhabi stays under
  2), and the drawn line is itself a ≤ 300-point simplification. A hairpin on a street circuit
  might show a car 2 to 3 px off the line in the preview, so we leave the step at 20 m.

## Measurements

Built from the same base (e30a7c5), prerendered `/` and `/races/2026`:

| What                        | Before (raw / gzip) | After (raw / gzip) |
| --------------------------- | ------------------- | ------------------ |
| Opening lap excerpt         | 24.3 KB / 9.5 KB    | 13.6 KB / 5.4 KB   |
| of which `track.points`     | 11.8 KB / 4.8 KB    | 2.0 KB / 0.9 KB    |
| of which `classification`   | 1.0 KB (22 rows)    | 46 B (1 row)       |
| `/` HTML                    | 327.5 KB / 62.6 KB  | 226.0 KB / 56.8 KB |
| `/` RSC                     | 92.5 KB / 34.3 KB   | 81.7 KB / 29.8 KB  |
| `/races/2026` HTML          | 299.1 KB / 47.2 KB  | 209.0 KB / 45.8 KB |
| `/races/2026` path `d`s     | 74 (25 unique)      | 25 (+1 icon)       |
| `/races/2026` `offset-path` | 23                  | 0                  |
