# Weekend sessions

Status: Approved
Branch: `claude/practical-feynman-3vpjwi` (this cloud session's branch)

## Why

A race weekend is up to seven sessions, and the site shows three of them. Visitors get every
session's result as soon as it has been run, and can rewatch qualifying and sprint qualifying the
way they already rewatch the race and the sprint.

## Scope

In:

- Results for Practice 1, 2 and 3 and sprint qualifying (new). Qualifying and sprint keep theirs.
- A session switcher on the race page, for every season (2023 on).
- Results during a race weekend: a finished session shows before the Grand Prix has been run.
- Replays for qualifying and sprint qualifying.

Out (not this time):

- Practice replays, pre-season testing, and share features of any kind.
- Sprint replays: already live.
- Lap chart, tyres, fastest laps and compare for sessions other than the race.

## How it works

### Session switcher (part 1)

- Under the podium, a row of the weekend's sessions in the order they were run, e.g. "Practice 1 ·
  Sprint qualifying · Sprint · Qualifying · Race". Race is selected on the race page.
- The seven race tabs (Classification to Championship) sit under it and show for Race only. The
  "Qualifying" and "Sprint" tabs move up into the switcher; their URLs don't change.
- New URLs: `/races/<year>/<slug>/practice-1` (`-2`, `-3`) and `/sprint-qualifying`.
- Only sessions that exist and weren't cancelled are listed. One not run yet is listed, not
  linked, with its day and time.
- Before the Grand Prix is run, the page shows the switcher and the newest finished session.
- At 375px the row scrolls sideways, as the tab bar does now, with the selected one in view.

### Results (part 1)

- Practice: position, driver, best time, gap to the fastest, laps.
- Sprint qualifying: the existing `Qualifying` table, labelled SQ1, SQ2, SQ3.
- A driver with no time shows "No time" and sits last.

### Qualifying replay (part 2)

- "Watch replay" on the Qualifying and Sprint qualifying results. URLs:
  `/races/<year>/<slug>/qualifying/replay` and `/sprint-qualifying/replay`.
- Same player: map, tower, controls, feed, driver panel, weather and shortcuts.
- **Tower:** drivers by best time in the current part. The column shows Gap (to the fastest) or
  Time. A line marks the elimination zone; eliminated drivers stay below it, dimmed. PIT shows for
  a car in the garage.
- **Header:** "Q1", "Q2" or "Q3" with the part's time left, in place of the lap counter.
- **Deleted laps:** a time counts until race control deletes it, then the driver drops back, as
  happened live.
- **Driver panel:** each lap with its sectors, marked as an out lap, a timed lap or deleted.
- **Controls:** Q1, Q2 and Q3 marked on the scrubber. "Next moment" stops at part starts, red
  flags and each new fastest time.
- **Breaks:** playback jumps from the end of one part (the last car's lap after the flag) to the
  start of the next, and the scrubber leaves the break out.
- No start lights or launch sound: there is no race start.
- When a part ends, the order becomes the official one.

## Motion

- Switcher: the selected marker slides with the existing tab indicator (`layoutId`, same spring);
  content changes as the race tabs do. Interrupted, it heads for the new target.
- Tower: the existing row reorder (`TOWER_REORDER_SPRING`) and position flash. The elimination
  line doesn't animate.
- Part change: the header label fades, 150 ms ease-out.
- Reduced motion: no slide or reorder; everything swaps in place.

## Data and rendering

Checked on OpenF1 (2023 to 2026):

- `sessions` lists all of them. `session_result` has a single `duration` for practice and
  `[Q1, Q2, Q3]` for qualifying and sprint qualifying.
- Qualifying has `laps`, `stints`, `position`, `weather`, `race_control` and `location`; never
  `intervals`; `pit` and `team_radio` only sometimes. Out laps (`is_pit_out_lap`) carry a time that
  includes the wait in the garage.
- Parts come from race control's "SESSION STARTED" and chequered flags, not `date_start` (an hour
  out for 2023 Australia) or `qualifying_phase` (often missing). A red flag gives a part more than
  one start, and a session can hold more than three chequered flags (2024 Monaco).
- Best laps minus deleted ones match the official times for 584 of 591 results over 13 sessions, so
  the official order takes over at the end of each part.

Shape:

- `Race.sessions`: key, kind, start, end and status of each session, from the `sessions` request
  the season already makes. `seasons.json` is regenerated.
- `ReplayTimeline` gains an optional `qualifying` block (parts, deleted laps, eliminations). It's
  absent for races, so `REPLAY_VERSION` stays 5 and no committed race replay is rebuilt.

Rendering:

- Result pages: hero and switcher in the shell; each result streams in its own `<Suspense>` with a
  matching skeleton. `cacheLife('max')` once final, `hours` until then, `minutes` while a session
  is settling. `generateStaticParams` as the race page: the latest race only.
- Replay pages: as the sprint replay page.
- **No page gets slower.** Qualifying-only player code loads on qualifying replays only. Initial JS
  of the home, season, race and race replay pages stays within 1 KB of master.

## Stages

Part 1, results:

1. **Sessions in the season** (server): `Race.sessions`, statuses, regenerated `seasons.json`.
2. **Practice and sprint qualifying results** (server): getters, builders, committed results.
3. **Session switcher and result pages** (server + app): switcher, routes, tables, skeletons,
   weekend state before the race.

Part 2, replays:

4. **Qualifying timeline** (server): parts, deleted laps, order, route handler, daily pre-build.
5. **Qualifying player** (app): tower, header, driver panel, scrubber, moments.
6. **Replay pages and links** (server + app).
7. **Committed replays** (server): `npm run data:races` also writes the last three finished seasons'
   qualifying and sprint qualifying replays.

## Acceptance criteria

- **AC1** Every session of a weekend that wasn't cancelled is in the switcher, in the order run.
- **AC2** Practice 1 to 3 and sprint qualifying results match OpenF1's `session_result`.
- **AC3** Existing `/qualifying` and `/sprint` URLs still work and select their session.
- **AC4** Before the Grand Prix, finished sessions show and later ones show their start time.
- **AC5** The switcher works by keyboard and at 375px, with nothing cut off.
- **AC6** Qualifying and sprint qualifying replays play from Q1's start to the end of Q3.
- **AC7** At the end of each part the tower's order and times equal the official result.
- **AC8** A deleted lap counts until the moment race control deletes it, and not after.
- **AC9** Red-flagged parts show the red flag and resume with the right time left.
- **AC10** Race and sprint replays behave as before, and initial JS stays within 1 KB of master.
- **AC11** Playback and scrubbing never land in a break between parts.
- **AC12** A session with no usable data says so, instead of a broken page.

## QA notes

Red-flagged parts (2023 Australia Q1, 2026 Abu Dhabi Q2), a session with more than three chequered
flags (2024 Monaco), reinstated laps (2026, session 11322), a driver with no time or no place, 20
and 22 cars, cancelled weekends, weekends with one practice, scrubbing between parts, every speed,
375px, keyboard, screen reader, reduced motion.

## Screenshots

| Shot              | Route                                     | Viewport        | Motion | Steps               |
| ----------------- | ----------------------------------------- | --------------- | ------ | ------------------- |
| Switcher, race    | `/races/2026/chinese`                     | desktop, mobile | off    |                     |
| Practice result   | `/races/2026/chinese/practice-1`          | desktop, mobile | off    |                     |
| Sprint qualifying | `/races/2026/chinese/sprint-qualifying`   | desktop, mobile | off    |                     |
| Qualifying replay | `/races/2026/chinese/qualifying/replay`   | desktop, mobile | on     | play in Q1, then Q3 |
| Driver panel      | `/races/2026/chinese/qualifying/replay`   | desktop, mobile | off    | open a driver       |
| Red flag          | `/races/2026/abu-dhabi/qualifying/replay` | desktop         | off    | seek to Q2's flag   |

## Open questions

None.

## Decisions

All 2026-12-24, by the user:

1. **Where the sessions go:** a session switcher above the race tabs.
2. **Delivery:** two pull requests, results (stages 1 to 3) first, then replays (stages 4 to 7).
3. **Breaks between parts:** playback skips them.
4. **Qualifying replays from the last three seasons:** committed, as for races.

While building part 1:

5. **Laps on phones:** under the driver's name, as the race table does with grid places, because a
   fifth column doesn't fit at 375px.
6. **2026 Las Vegas, Practice 1:** the track was so wet that hardly anyone ran, and nobody set a
   time. The page says no lap times were recorded, and that weekend isn't committed.
7. **The pill doesn't overshoot** as the tab underline does: it would leave the switcher's frame.
8. **The switcher opts out of the React Compiler** (`'use no memo'`): it only renders again when the
   page changes, and the compiler's caching took race pages past the 1 KB limit.
