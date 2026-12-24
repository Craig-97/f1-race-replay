# Richer race pages, replay events and season standings

Status: Approved
Branch: `claude/practical-feynman-3vpjwi`

## Why

The race page stops at a result, and the replay shows cars and gaps but not why things happened.
This adds the story of a weekend (photos, grid, qualifying, lap chart, tyres, driver comparison,
sprints), what race control and the drivers said during the replay, and a season view.

## Scope

In: driver photos; grid and places gained; Qualifying, Lap chart, Tyres and Compare tabs; Sprint
tab and sprint replays; race feed (race control, team radio, on-track events) and key moments in
the replay; fastest-lap telemetry; season standings and driver pages. Delete CLAUDE.md's rule on
official logos.

Out: anything for sharing (links to a moment, social preview images); telemetry for whole races;
sprint qualifying results; lap chart, tyres and compare for sprints.

## How it works

**Photos.** `DriverPhoto` shows OpenF1's headshot through `next/image`, or the driver's code on
their team colour when there is none. On the podium cards (P1 largest), the replay's driver
panel, Compare and the driver page.

**Classification.** A Grid column from `sm` ("8", then ▲5 / ▼2 / –); under the surname on phones
("Grid 8 ▲5"). Podium cards say "Started P8" with the places gained. No grid known: "–".

**Race tabs**, in order: Classification, Qualifying, Lap chart, Tyres, Fastest laps, Compare,
Championship, and Sprint (last, sprint weekends only). The bar scrolls sideways when it doesn't
fit and keeps the open tab in view.

- _Qualifying_ (`/qualifying`): position, driver, Q1, Q2, Q3 (the best time of each in purple), and
  the gap to pole. Dividers "Out in Q2" and "Out in Q1". On phones each row shows its last session's time.
- _Lap chart_ (`/lap-chart`): a line per driver, position by lap from the grid, driver codes at
  the right-hand end. Pointing at, focusing or tapping a driver (line, or button in the legend)
  brings their line forward and fades the rest.
- _Tyres_ (`/tyres`): a bar per driver in finishing order, a segment per stint in the compound's
  colour with its letter and laps; compound legend.
- _Compare_ (`/compare`): two driver pickers (P1 and P2 to start); the gap between them at each
  lap's end, their lap times, and fastest-lap telemetry (speed, throttle, brake, gear against
  distance round the lap). Pointing at a chart (or arrow keys) reads out the values there.
- _Sprint_ (`/sprint`): the sprint classification with **Watch sprint replay**, to
  `/races/[year]/[slug]/sprint/replay`: the same player.

**Replay.**

- _Race feed_: a button over the map's bottom-right corner opens a panel in the driver panel's
  place (one at a time): everything so far, newest first, filtered by All / Race control / Radio /
  On track. Nothing from later shows. Escape or Close closes it. `F` toggles it.
- _Event card_: as the replay plays through an event, a card shows over the map's bottom-left
  corner for about 5 s. Seeks don't fire cards for what they skip.
- _Team radio_: a card or feed row has a Play / Stop button. At 1× and 2× with sound on, a clip
  plays by itself as its moment passes; pausing, seeking, muting or a faster speed stops it. The
  feed has an "Auto-play radio" switch, remembered.
- _Key moments_: ticks over the scrubber for on-track passes into the top three, retirements,
  top-three pit stops, and Safety Car / VSC / red-flag starts. **Next moment** (`N`; `P` for the
  previous one) goes to 5 s before it.

**Season.** The season page links to **Standings** (`/races/[year]/standings`): a points-by-round
chart (drivers or constructors) above both tables. Driver names link to
`/races/[year]/drivers/[code]`: photo, team, championship place, points, wins, podiums, best
finish, a points chart and every race's grid, finish and points. The classification's
drivers link there too.

## Motion

- Charts wipe in left to right once, 0.7 s ease-out (transform only). Faded lines change opacity
  over 0.15 s. Reduced motion: no wipe.
- Event card: springs up 12px and fades in (bounce 0.2, 0.35 s); fades out 0.15 s. Reduced motion: fade only.
- Feed panel: as the driver panel. A new feed row fades in and rises 8px.
- Podium photos rise with their cards. Tyre bars grow by `scaleX`, 15 ms apart. Reduced motion: static.

## Data and rendering

New OpenF1 endpoints: `starting_grid` (by qualifying session), `team_radio`, `overtakes`,
`car_data` (one driver, one lap). New fields: `drivers.headshot_url`, `pit.stop_duration`,
`session_result.duration` as a list for qualifying.

- `Race` gains `qualifyingKey` and `sprint` (session, qualifying session, times, status, winner).
- Timeline v5: `drivers[].photo`, `raceControl`, `radio`, `overtakes`, stationary times. Radio and
  overtakes are optional data, like weather. Radio times come from the clip's file name (local
  time), as OpenF1's `date` is when it was published.
- `src/data/races/<key>.json` gains `qualifying` and `laps`; sprints get files too.
- `src/data/standings/<year>.json`: a finished season's points and results by round.

| Route                                  | Rendering                                                                         |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| New race tabs                          | as Fastest laps: shell + Suspense, latest race prerendered, ISR, `max` when final |
| `/races/[year]/[slug]/sprint/replay`   | as the replay page; the latest sprint prerendered                                 |
| `/races/[year]/standings`              | every season prerendered; `max` for finished ones, `hours` otherwise              |
| `/races/[year]/drivers/[driver]`       | the newest season's prerendered, others ISR                                       |
| `/api/telemetry/[sessionKey]/[driver]` | ISR route handler, `max` once final; 404 for an unknown race or driver            |

Client: charts, pickers, feed, moments. Telemetry loads with TanStack Query when its chart nears the screen.

## Stages

1. **Sessions and results** (server): schemas, getters, `Race`, classification, qualifying, lap history.
2. **Timeline v5** (server): race control, radio, overtakes, photos.
3. **Season stats and telemetry** (server).
4. **Committed data** (server): scripts, then `data:seasons` and `data:races`.
5. **Photos and grid** (app).
6. **Race tabs** (app): qualifying, lap chart, tyres, compare with telemetry.
7. **Sprints** (server + app).
8. **Replay feed, radio and key moments** (app).
9. **Season standings and driver pages** (server + app).

## Acceptance criteria

- **AC1** The podium shows each driver's photo; a driver without one shows their code on the team colour.
- **AC2** The classification shows each driver's grid place and places gained or lost.
- **AC3** Qualifying lists every driver with Q1-Q3 times, the gap to pole, and who went out where.
- **AC4** The lap chart draws every driver from grid to finish, ends a retired car's line at its last lap, and can pick out a driver by pointer, touch or keyboard.
- **AC5** Tyres shows every driver's stints with compounds and lap counts.
- **AC6** Compare shows gap, lap times and fastest-lap telemetry for any two drivers, and says so when telemetry can't load.
- **AC7** The race feed lists race control messages, radio and on-track events up to the replay's moment and nothing later.
- **AC8** A radio clip plays by itself only at 1× or 2×, unmuted, playing and with auto-play on, and stops on pause, seek, mute, a faster speed or leaving the page.
- **AC9** Next / previous moment go to the right moments, by button and by key; the ticks match them.
- **AC10** A sprint weekend has a Sprint tab with its result and a working replay; others have no such tab.
- **AC11** The standings page shows both championships by round; every driver has a page.
- **AC12** Races without the new data (null photo, no radio, no grid) still render.
- **AC13** Nothing scrolls the page sideways at 375px; reduced motion shows final states.
- **AC14** The official-logo rule is gone from CLAUDE.md.

## QA notes

Retirements on lap 1, non-starters, pit-lane starts (no grid), lapped cars, red-flagged races (São
Paulo 2023), a driver with two car numbers in a season (Bearman 2024), a driver replaced mid-season, seasons with
null photos (2023), qualifying with no time set, the feed after a long seek backwards, a radio clip that fails to load.

## Screenshots

Desktop and 375px mobile, motion off: race page (podium, classification), each new tab, sprint
tab, sprint replay, replay with the feed open, driver panel, standings, driver page. Videos: replay with cards
and radio, Next moment, chart entrance and highlight, podium entrance.

## Decisions

- 2026-12-24: the user approved ideas 1-8 and 10-13 and the PR, with no share features. Social
  preview images only show on shared links, so they are out too.
- 2026-12-24: telemetry is fetched on demand (one OpenF1 request per driver, then cached), not
  committed: it would more than double each race's build.
- 2026-12-24: key moments are kept to the top three so the scrubber stays readable; the feed lists more.
- 2026-12-24: F1 keeps one current photo per driver, so older seasons show today's kit.
- 2026-12-24: only the big events get a card (flags, Safety Cars, penalties, retirements, radio, passes
  for the top ten, pit stops from the top three); the rest are in the feed alone. Key moments within 8
  s of each other are one.
- 2026-12-24: the mute button stays for the whole race when there is team radio, not only the start.
- 2026-12-24: line-end labels on the standings chart leave out those that would touch; the buttons
  under it name every line.
- 2026-12-24: telemetry on Compare is each driver's fastest race lap only.
