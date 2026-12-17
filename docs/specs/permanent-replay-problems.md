# Permanent data problems are not OpenF1 failures (RB-03)

Status: Approved
Branch: `claude/permanent-replay-problems-cc4721` (stacked on #18)

## Why

A race with no timed laps, no lap or position data to find lights out, or too few location
samples in its outline lap throws a plain `Error` while its replay is built. That counts as an
OpenF1 failure: nothing is cached, every visit rebuilds it (~14 OpenF1 requests), the visitor is
told to try again in a minute, and the browser retries for about two minutes. These are problems
with the data, not with OpenF1 being up: they should be the same "can't be replayed" answer a
race with incomplete laps already gets.

## Scope

In:

- `replayWindow` (`src/lib/replay/window.ts`) and `buildOutline` (`src/lib/track/outline.ts`)
  throw a typed error for the three cases.
- `assembleTimeline` turns it into `NotReplayableError`, so `getReplayTimeline` answers
  `unavailable` (cached for minutes) and the route answers 409 with its existing message.
- Tests for each case, from the pure helper up to the route's response.

Out (not this time):

- How long an `unavailable` answer is kept (`minutes`): audit item SV-10.
- The route's message wording and status (`src/app/api/replays/*`, PR #17).
- The cron's handling of unavailable races (RB-01, PR #17).

## How it works

No visible change beyond the answer. Visiting `/races/<year>/<slug>/replay` for such a race shows
the existing "can't be replayed" state (409, reason `unavailable`, "This race's data isn't
complete enough to replay yet.") instead of the "try again" state, and the client doesn't retry
(409 is already not retryable in `src/lib/replay/query.ts`).

## Motion

None.

## Data and rendering

- No new OpenF1 requests.
- New shared error `MissingDataError` in `src/lib/errors/` (`missingData.ts`, barrel
  `index.ts`): a step that can't work from the data it was given. `src/lib/track` is below
  `src/lib/replay` (replay imports track), so `buildOutline` can't import `NotReplayableError`
  from replay without a cycle, and neither helper knows the session key the error's message
  carries. Both helpers throw `MissingDataError`; `assembleTimeline` (which has the key) wraps
  the two calls and rethrows it as `NotReplayableError(sessionKey, [message])`. Anything else
  passes through unchanged.
- Messages, lower case like the other problems: `no lap or position data to find lights out`,
  `no timed laps`, `too few location samples for an outline (<n>)`.
- `getReplayTimeline` is unchanged: `NotReplayableError` → `{ ok: false, reason: 'unavailable' }`
  with `cacheLife('minutes')`. The route and the timeline's shape are unchanged (no version bump).
- `scripts/data/circuits.mts` calls `buildOutline` directly; a `MissingDataError` there still
  stops the script with its message, as before.

## Stages

1. **Typed error for permanent data problems** (server): `src/lib/errors/*`,
   `src/lib/replay/window.ts`, `src/lib/track/outline.ts`, `src/lib/data/assembleTimeline.ts`,
   tests in `src/lib/replay/window.test.ts` (new: `build.test.ts` belongs to PR #19),
   `src/lib/track/outline.test.ts`, `src/lib/data/assembleTimeline.test.ts` and a new
   end-to-end test `src/lib/data/notReplayable.test.ts`.

## Acceptance criteria

- **AC1** `replayWindow` throws `MissingDataError` when there is no lap-1 start and no position
  change after the session start, and when no lap is timed.
- **AC2** `buildOutline` throws `MissingDataError` when its lap has fewer than 20 distinct
  samples.
- **AC3** For each of the three cases, `assembleTimeline` rejects with `NotReplayableError` whose
  `problems` holds that case's message, and logs it the way other not-built races are logged.
- **AC4** For each of the three cases, `getReplayTimeline` answers
  `{ ok: false, reason: 'unavailable' }` and calls `cacheLife('minutes')`, and
  `GET /api/replays/<key>` answers 409 with `reason: 'unavailable'` and the unavailable message,
  not 503 / `failed`.
- **AC5** Any other error from those steps (a bug, an OpenF1 failure) still ends as `failed`,
  uncached.

## QA notes

- A race whose laps have start times but no durations (no timed laps) but position data exists.
- A race with laps but none numbered 1 and no position changes after the start.
- An outline lap whose samples are mostly duplicates (stale location): fewer than 20 distinct.
- That `instanceof` survives: the conversion happens inside the cache scope.

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

- 2026-12-17: Settled without stopping, per the user's standing rule for audit fixes.
- **Where the error lives:** a new `MissingDataError` in `src/lib/errors`, converted to
  `NotReplayableError` in `assembleTimeline`, rather than moving `NotReplayableError` (its
  constructor needs the session key, which the geometry and window helpers don't and shouldn't
  have) or importing replay from track (a cycle).
- **How long it's kept:** `minutes`, like every `unavailable` answer. A longer life for races
  whose result is final is SV-10's job.
- **Message:** the existing unavailable message; its "yet" is honest enough while OpenF1 may
  still fill a race in, and the route file belongs to PR #17.
- **Outline lap (from code review):** with the outline's sample check now a cached answer, one
  lap OpenF1 timed implausibly short would make a buildable race unavailable. The outline is
  taken from the quickest fresh lap it can be drawn from, skipping such laps, and "no lap with
  fresh location data" is logged like the other not-built races.
