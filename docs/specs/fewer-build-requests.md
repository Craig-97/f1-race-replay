# Fewer build requests, longer "unavailable" (SV-06, SV-10, part of SV-05)

Status: Built
Branch: `fix/fewer-build-requests`

## Why

A build makes 37 OpenF1 requests against a limit of 30 a minute, so "Generating static pages"
always waits for a second minute (43 s measured). Four requests are exact repeats and twelve fetch
seasons that are over. Separately, an old race whose data is permanently incomplete is rebuilt
(13-14 requests) every few minutes on later visits.

## Scope

In:

- Shared cached getters for a race's results, drivers, laps and stints, used by the timeline
  build, the race result and the fastest laps (SV-06).
- Finished seasons (2023-2025) committed as `src/data/seasons.json`, with a script that
  regenerates them (SV-06). Race lookups by session key search them first, so a cold 2023 replay
  no longer walks the seasons through OpenF1 (SV-05).
- "Unavailable" kept for minutes while the race is settling, weeks afterwards (SV-10).

Out (not this time):

- A shared rate limiter (SV-07), outage budgets (SV-08).
- Passing a year hint through routes: committed seasons make the walk free without it.

## How it works

No visible change. Same pages, same data.

## Motion

None.

## Data and rendering

- **Finished seasons.** `scripts/data/seasons.mts` (`npm run data:seasons`) builds each season
  from `FIRST_SEASON` up to the year before the current UTC year with `loadSeason` (the same four
  requests and `buildSeason` the app's fill uses), and writes those whose every race is settled
  and final (`seasonIsFinal`) to `src/data/seasons.json`. A season that isn't final is left out,
  even if the file had it (and so read from OpenF1); only a failed one keeps what the file had.
- `getSeason(year)` is no longer cached itself: it returns the committed season when the file has
  that year, and otherwise the cached OpenF1 fill (`fetchSeason`, `'use cache: remote'`, same
  lifetimes as before: `max` / `minutes` / `hours`). Committed seasons need no cache: they are in
  the bundle.
- `getRaceBySessionKey` looks in the committed seasons first, then the others newest first.
- **Shared race data** (`src/lib/data/raceData.ts`): `getRaceDrivers`, `getRaceLaps`,
  `getRaceStints`, `getRaceResultRows`, each `'use cache: remote'` with tag `race-<key>`, taking
  `{ sessionKey, final }`. `final` is `!resultMayChange(endsAt, now)` at the caller, and is part
  of the cache key, so an entry read by a caller that thinks the result is final was itself
  fetched after the result became final: no cached copy from before carries over into a `max`
  entry. `final` entries are kept for `days`, not `max`, so an empty or incomplete answer isn't
  pinned and rechecks see OpenF1's fixes within a day; others for 5 minutes (`{ stale: 300, revalidate: 300,
expire: 3600 }`), so a settling race rechecked every few minutes sees fresh data.
- The timeline build, `getRaceResult` and `getFastestLaps` read these instead of OpenF1, each
  nested read wrapped with `rethrowFresh`. Their own lifetimes don't change.
- **SV-10.** `buildTimeline`'s "unavailable": `minutes` while `resultMayChange` (settling),
  `weeks` afterwards (`days` would revalidate daily, so the daily cron would still rebuild it).

## Stages

1. **Finished seasons** (server): `seasonIsFinal` in `src/lib/season/status.ts`, the script,
   `src/data/seasons.json`, `src/lib/data/finishedSeasons.ts`, `season.ts`, tests.
2. **Shared race data and SV-10** (server): `raceData.ts`, `assembleTimeline.ts`, `replay.ts`,
   `raceResult.ts`, `fastestLaps.ts`, tests.

## Acceptance criteria

- **AC1** A clean `npm run build` (no `.next`) makes at most 21 OpenF1 requests, counted from its
  `OpenF1 usage` lines, and logs no season fill for 2023-2025.
- **AC2** `getSeason` for a committed year returns the committed races without calling OpenF1;
  the current year (and any year not in the file) still comes from OpenF1.
- **AC3** `getRaceBySessionKey` finds a committed race without fetching any season.
- **AC4** The script writes only years before the current UTC year whose races are all finished
  or cancelled with a final result, keeps previous entries for years it couldn't build, and
  `src/data/seasons.json` passes a test that every race in it is settled and its year matches.
- **AC5** The timeline build, race result and fastest laps read results, drivers, laps and stints
  through the shared getters, with `final` from `resultMayChange`; lifetimes of their own entries
  are unchanged.
- **AC6** An "unavailable" timeline is kept for `minutes` while `resultMayChange` holds and for
  `weeks` after.
- **AC7** typecheck, lint, format, tests and build pass; the route table is unchanged.

## QA notes

- A year in the file but past the current year can't happen (the script only writes earlier
  years), but `getSeason` for a year not in the file must still hit the guard in `fetchSeason`.
- January: the previous season isn't in the file until the script runs; it comes from OpenF1.
- A build straddling the moment a result becomes final reads both `final` entries once: harmless.

## Measurements

Clean `npm run build` (no `.next`), counted from `OpenF1 usage` lines:

|                              | master | this branch |
| ---------------------------- | ------ | ----------- |
| OpenF1 requests              | 37     | 21          |
| "Generating static pages"    | 43 s   | 1.5 s       |
| Route table                  | -      | unchanged   |

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

- 2026-12-17: A season counts as finished when its year is before the current UTC year and every
  race in it is cancelled or finished with a final result (`resultMayChange` false). Only the
  script decides this; the app trusts the file, so it needs no clock to choose. The current year
  always comes from OpenF1.
- 2026-12-17: The file holds built `Race[]` per year (not raw OpenF1 rows): reading it costs
  nothing. If `buildSeason` changes, re-run the script; a test checks the file still has the
  `Race` shape.
- 2026-12-17: `final` is a getter argument rather than computed inside, so pre-final and
  post-final copies are separate entries. This keeps every consumer's existing lifetime rule
  correct without adding another day to `cachedResultMayChange`.
- 2026-12-17: Getters measure their own `OpenF1 usage` (scopes `race-drivers`, `race-laps`,
  `race-stints`, `race-results`), since counters don't nest.
- 2026-12-17 (review): shared `final` entries are `days`, not `max` (QA: `max` pinned empty laps
  or results for good), and "unavailable" after settling is `weeks`, not `days` (review: `days`
  revalidates daily). The script builds through `loadSeason`, shared with `fetchSeason`.
- 2026-12-17: No year hint is threaded through routes (SV-05): with finished seasons committed, the
  walk only touches the current season.
