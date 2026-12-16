# Late result changes reach every page

Status: Built
Branch: `fix/settle-late-results`

## Why

Audit item DC-01 (`docs/audit/report.md`). A race counts as finished 30 minutes after it ends, and
from then its classification, standings and replay are cached for good (`max`, 30 days). If the
stewards disqualify or penalise a driver hours later, a visitor can see the old result for up to
30 days. While a race's result can still change, everything that shows it should refresh hourly.

## Scope

In:

- One shared rule: a race's result may still change for 3 days after it ends (the replay's
  existing settling period).
- During those 3 days, cache for `hours` (never `max`): the race result, the championship
  standings, the fastest laps table (it is built from the classification) and the replay
  timeline (its final order comes from the classification).
- After them, the current lifetimes are unchanged.

Out (not this time):

- The landing page's opening-lap excerpt (`getOpeningLap`): it carries the classification, but
  the preview never shows it (audit SV-11).
- The hourly race pages (SV-02) and cross-deploy caching (SV-04).
- Changing other lifetimes (seasons, `unavailable` replays).

## How it works

No visible change for a settled race. For a race that ended less than 3 days ago, a change OpenF1
makes to its result shows on the race page, the Championship and Fastest laps tabs, and in the
replay's final order within about an hour of the next visit (the `hours` profile: revalidate
1 h, expire 1 day), instead of up to 30 days later.

## Motion

None.

## Data and rendering

- No new OpenF1 requests per fill. Rebuilds are more frequent for 3 days after each race: at most
  one timeline build (13-14 requests) an hour per visited race, plus 2-3 requests each for the
  result tabs. The cron's daily pre-build is unchanged.
- `src/lib/season/status.ts`: `RESULT_FINAL_AFTER_MS` (3 days) and `resultMayChange(endsAt, now)`.
- `getRaceResult({ sessionKey, endsAt })` and `getFastestLaps({ sessionKey, endsAt })` take the
  race's end time (they took only the session key), so each can choose its lifetime.
  `getRaceStandings` already has the race from its season.
- `buildTimeline` (in `replay.ts`): `hours` for the whole settling period, not only when its
  positions are approximate or weather is missing; `max` after. It takes `endsAt` (ISO) in place
  of `sessionEnd` (ms), so the rule has one input type.
- Route rendering is unchanged; lifetimes shown in the build's route table may not change, since
  only races that ended in the last 3 days are affected.

## Stages

1. **Settling rule and lifetimes** (server): `status.ts` (+ barrel), `raceResult.ts`,
   `fastestLaps.ts`, `raceStandings.ts`, `replay.ts`, `season.ts`, `raceParams.ts`, the fastest
   laps page, tests.

## Acceptance criteria

- **AC1** `getRaceResult` caches for `hours` while the race ended under 3 days ago, `max` after.
- **AC2** `getRaceStandings` caches for `hours` while the race ended under 4 days ago (3 days plus
  a day for the cached result it reads), even with both tables and every name in; `max` after once
  complete (`hours` while incomplete, as now).
- **AC3** `getFastestLaps` caches for `hours` while the race ended under 4 days ago (as AC2);
  after, `max` once there are timed laps (`hours` while there are none, as now).
- **AC4** A built replay timeline caches for `hours` while the race ended under 3 days ago,
  whatever its data quality, and `max` after.
- **AC5** All of them use the one rule from `src/lib/season`, with the boundary at exactly 3 days
  after `endsAt` (before: may change; at or after: final), or 4 days through
  `cachedResultMayChange` for data read through another cache entry.
- **AC6** No other lifetime, tag, request or route rendering changes; callers pass the race's
  `endsAt`.
- **AC7** The season lookups that carry each race's winner follow the same rule: `getSeason` is
  `max` only once every race is settled and none is within its 3 days; `getRace` and
  `getRaceBySessionKey` are `hours` (not `max`) for a finished race within 4 days (as AC2).

## QA notes

- A race exactly at the 3-day boundary, and one a minute either side.
- Sprint-weekend standings and a race whose standings are incomplete.
- A replay that is `unavailable` keeps `minutes`.
- The latest race prerendered at build time (within 3 days of a race weekend, it's `hours`).

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

2026-12-16 (settled by Claude; the user asked to skip the spec checkpoint):

- **Include fastest laps and the timeline, not only the result.** An explicit outer `cacheLife`
  wins over inner ones (bundled `cacheLife.md`, "Nested caching behavior"), so any entry holding
  the classification would keep a stale copy for good.
- **Reuse the replay's 3-day period** rather than a new one: penalties are almost always decided
  within hours, and it's one rule to reason about. Hourly rebuilds for 3 days cost at most ~14
  requests an hour per visited recent race.
- **Leave the landing page's excerpt alone**: it doesn't show the classification.
- **Data built on another cached copy of the result waits one more day (code review).**
  Fastest laps, standings, `getRace` and `getRaceBySessionKey` read the result through a cached
  entry that can be up to a day old (the `hours` profile's expiry). Switching them to `max` at
  exactly 3 days could freeze a copy from before a last-minute penalty for 30 days, while the
  Classification tab showed the new one. They use `cachedResultMayChange` (4 days); entries that
  read OpenF1 directly (result, season, timeline) keep `resultMayChange` (3 days). This adjusts
  the "3 days" in AC2, AC3 and AC7 to 4 days for those entries.
- **Rebased onto #15 (OpenF1 usage logging), 2026-12-16.** The getters keep #15's
  `measureOpenF1Usage` wrappers with this change's arguments and lifetimes. The timeline's usage
  outcome `built-incomplete` (data quality kept it for hours) becomes `built-settling` (the 3 days
  keep it for hours), since quality no longer sets the lifetime. `tabRequests.test.ts` now mocks
  the throttle: the two changes' tests together send over 30 requests, and the real 30-a-minute
  limit made the last one time out.
- **Include the season lookups (added while building).** Each `Race` carries its winner, and
  `getSeason`, `getRace` and `getRaceBySessionKey` cached finished races for good, so a winner
  disqualified after a season's last race would stay on the calendar. Mid-season, `getSeason`
  was already `hours`; this only changes the days after a season's finale.
