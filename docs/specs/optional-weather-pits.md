# Replays survive a weather or pit stop failure (RB-02)

Status: Approved
Branch: `claude/weather-failure-replay-8df3b8`

## Why

Weather and pit stops are optional in a replay (`completeness.ts` never counts them missing), but only when OpenF1 answers with an empty list. When either request fails (503, 429, timeout) the whole replay answers 500 and nothing is built. A visitor should get the replay without that extra data, and it should be rebuilt soon.

## Scope

In:

- `assembleTimeline` catches a failure of the weather or pit stop request, builds with an empty list, and reports what was left out.
- `buildTimeline` keeps a replay with something left out for `hours`, never `max`.
- Usage log outcome `built-partial` for such a build.
- Tests for both.

Out (not this time):

- Retrying inside the build (the OpenF1 client already retries).
- Any other request (drivers, laps, positions, intervals, stints, race control, results stay required).
- A visible "no weather" note in the UI (no visible change).

## How it works

`assembleTimeline` returns `{ timeline, missing }`, `missing` being the names of optional requests that failed (`'weather'`, `'pit stops'`), logged with `console.warn`. An empty list from OpenF1 is not a failure: it stays as before (`max` once the result is final). Next's control-flow errors are rethrown (`unstable_rethrow`).

## Motion

None.

## Data and rendering

- Endpoints unchanged. No route changes. Cache: a degraded build uses `cacheLife('hours')` regardless of age; clean builds as before (`hours` while settling, else `max`).

## Stages

1. **Server**: `assembleTimeline.ts`, `replay.ts`, `completeness.ts` comment, tests.

## Acceptance criteria

- **AC1** A weather 503 still yields a timeline with empty weather.
- **AC2** A pit stops 503 still yields a timeline with no pit stops.
- **AC3** A required request failing still throws.
- **AC4** A degraded build is cached with `hours` even for a race older than 3 days; a clean one stays `max`.
- **AC5** The usage log says `built-partial` for a degraded build.

## QA notes

Both optional requests failing together; empty (not failed) weather stays `max`.

## Screenshots

None: no visible change.

## Open questions

None.

## Decisions

- Pit stops get the same treatment as weather: `completeness.ts` already calls them optional, the tower copes with none, and a short lifetime means the gap is repaired within hours.
- Return a `missing` list rather than a boolean so the log and tests can say what was dropped.
- Runs alongside the other audit PRs; branch from master, not stacked.
