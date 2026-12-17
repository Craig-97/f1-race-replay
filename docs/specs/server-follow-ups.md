# Server follow-ups: SV-08 loose ends, RB-05, RB-06

Status: Approved
Branch: `fix/server-follow-ups`

## Why

Three things are left over on the server side. SV-08 (PR #27) left some follow-ups in its PR and
review. The daily replay cron (RB-05) dies without a summary when OpenF1 is down. The cron also
calls its own URL (RB-06), which Deployment Protection could answer with 401. None of this is
visible to visitors, but it stops lost builds, misleading logs and a cron that might be doing
nothing.

## Scope

In:

- **SV-08 (a)** Optional weather and pit-stop requests no longer spend or depend on the fill's
  shared 12-retry budget. Each keeps its own 3-retry cap.
- **SV-08 (b)** `optional()` stops logging "left out of the build" for a request that was cancelled
  because its fill had already ended (the build failed or ran out of time).
- **SV-08 (c)** The standings fill measures from its first line, so the season lookup falls inside
  its deadline.
- **SV-08 (d)** Decide whether live requests need a different deadline from builds. They keep
  150 s (see Decisions).
- **SV-08 (e)** Tests that replace `globalThis.openf1Schedule` put it back afterwards.
- **SV-08 (f)** The `usage.ts` deadline comment says what actually holds.
- **RB-05** The cron catches a failed season lookup, logs a summary and returns 503.
- **RB-06** The cron builds each replay through the data layer (`getReplayTimeline`) instead of
  fetching `/api/replays/<key>` on its own URL.

- **#28 review nits** (added on 2026-12-17 by the coordinating session):
  - Correct the `raceData.ts` comment ("about a day"), and note the extra retries the shared
    getters' separate fills allow in an outage. They're bounded, so no budget change.
  - Fix the `replay.test.ts` "minutes to days" comment.
  - The replay route and `getReplayTimeline` comments say a 409 unavailable is kept for `weeks`
    only from 4 days after the race (`hours` between 3 and 4 days).
  - Rename the `raceData.test.ts` test that only checks the rejection.

Out (not this time):

- SV-07 (a limiter shared across instances), and any change to retry counts or the budget's size.
- Warming the `/api/replays/<key>` response cache or the CDN from the cron (see Decisions).

## How it works

No visible change. Server behaviour:

1. `measureOpenF1Usage` keeps one 150 s default deadline for builds and live requests alike.
   An explicit `deadline` option still wins.
2. A new `outsideRetryBudget(work)` in `src/lib/openf1/usage.ts` runs `work` inside the current
   fill, so its requests still count towards the fill's usage line and are still cancelled with
   the fill. Its retries don't spend the fill's budget, and an empty budget doesn't stop them.
   Each request keeps the client's own cap of 3 retries. `assembleTimeline`'s `optional()` runs
   weather and pit stops through it.
3. When an optional request fails after the fill's signal has aborted, `optional()` returns null
   without logging. The build has already failed or timed out, and that error is logged.
4. `getRaceStandings` calls `measureOpenF1Usage` before `getSeason`. A cold current season is its
   own cached fill, which counts its own requests, but its wall time now falls inside the
   standings deadline.
5. Cron: `prebuildReplays` takes a `replay(sessionKey)` function and no longer takes an `origin`.
   It defaults to `getReplayTimeline` and reports how many OpenF1 requests the process sent
   during the call (a new process-wide counter, `openF1RequestCount()`). The results map like
   this:
   - `ok` with 0 requests is **cached**, and `ok` with any requests is **built**.
   - `not-found`, `not-finished` and `unavailable` are **skipped**.
   - `failed` is **failed**: the run skips it, and stops after 3 in a row, as before.
   - A result that cost requests counts as a cold start for the 40 s gap, as a non-cache response
     did before.
   - A replay still running at the run's deadline counts as failed and stops the run (as the
     fetch timeout did). Its fill keeps running until Vercel stops the function.
6. Cron route: when the finished-race lookup (`getSeasonYears` / `getSeason`) throws, it logs
   `Replay pre-build failed` with the error. It then logs the usual `Replay pre-build` line with
   `{ built: [], cached: [], skipped: [], stopped: 'seasons' }` and returns that JSON with status
   503.

## Motion

None.

## Data and rendering

- No new OpenF1 endpoints, and the timeline's shape is unchanged (no version bump).
- No cache changes. `getReplayTimeline`'s `'use cache: remote'` fill (`buildTimeline`) is the
  same entry whether the replay route or the cron calls it: the same function and the same
  arguments, so the same key.
- `/api/cron/replays` stays dynamic. `/api/replays/[sessionKey]` is unchanged.

## Stages

1. **OpenF1 fill bounds** (server): `usage.ts` (`outsideRetryBudget`, request counter,
   comments), `client.ts` (reads the budget through the fill), `index.ts` exports, and
   tests (`usage.test.ts`, `fillBounds.test.ts` with schedule restore,
   `raceLocationOutage.test.ts` restore).
2. **Data layer** (server): `assembleTimeline.ts` (`optional()` outside the budget and quiet when
   cancelled), `raceStandings.ts` (measure from the top), and their tests.
3. **Cron** (server): `src/lib/cron/prebuildReplays.ts` (build through `replay`, no origin),
   `src/app/api/cron/replays/route.ts` (RB-05 catch, no origin) and their tests.

## Acceptance criteria

- **AC1** Within one fill whose budget is used up, a failing weather or pit-stop request is still
  retried up to 3 times, and those retries leave the fill's budget untouched. The requests and
  retries still count on the fill's usage line.
- **AC2** An optional request still running when its fill ends is cancelled, as before. It doesn't
  log "left out of the build". An optional request that fails while the fill is still running
  still logs it.
- **AC3** `getRaceStandings` calls `getSeason` inside `measureOpenF1Usage`.
- **AC4** Without an explicit `deadline`, a fill is cancelled at 150 s in every phase. The
  cached code reads no env var to choose it.
- **AC5** Every test that replaces `globalThis.openf1Schedule` puts the original back afterwards.
- **AC6** The `usage.ts` comments no longer claim every fill finishes under 162 s, and they explain
  why one deadline serves builds and live requests.
- **AC7** When the season lookup throws, the cron route returns 503 with
  `{ built: [], cached: [], skipped: [], stopped: 'seasons' }`, logs that summary and the error,
  and doesn't call `prebuildReplays`.
- **AC8** The cron sends no HTTP request to its own origin. It builds each race through
  `getReplayTimeline`, with the same ordering, the 40 s cold gap, the time stop, the failure stop
  and the summary as before.
- **AC9** A replay served from the cache (no OpenF1 request) counts as cached and doesn't start the
  40 s gap. One that sent requests (built, unavailable or failed) does.
- **AC10** typecheck, lint, format, every test and the production build pass, and no route's
  rendering changes.

## QA notes

- `outsideRetryBudget` outside any fill: it is a no-op, and the requests have no fill and no
  budget.
- A nested `outsideRetryBudget`.
- An optional request that fails before a required one, and one that fails after it.
- A deadline abort and a normal end abort, both with an optional request in flight.
- The cron with an empty list of races, every race cached, 3 failures in a row, and a replay
  that never settles before the deadline.
- `getSeason` throwing as well as `getSeasonYears` throwing.

## Screenshots

None: no visible change.

## Open questions

None left: settled below.

## Decisions

2026-12-17, settled by the builder under the user's standing rule to skip checkpoints:

1. **Live deadline (d): keep 150 s for live requests too.** At first we chose 240 s at request
   time, picked by `process.env.NEXT_PHASE`. Building it showed a problem in Next 16.5's
   `use-cache-wrapper.js` (`computeCacheKeyImplementationPart`): a durable cache entry's handler
   key includes a hash of the values of the env vars its code reads. `NEXT_PHASE` is
   `phase-production-build` during the build and unset at runtime, so every entry filled during
   the build (the latest timeline, standings, seasons) would be missed at request time and built
   again. Reading the phase from Next internals instead would break on upgrades. There's also
   little to gain:
   - A build is ~14 requests at 30 a minute, so even three cold builds sharing the queue finish
     in about 90 s.
   - A cut-short build answers 503 and caches nothing, and the browser retries it at 30 s and
     at 90 s.
   - Dropping the deadline would let an outage hold requests until Vercel kills the function.
   The `usage.ts` comment now says this.
2. **RB-06: remove the self-call.** The cron calls `getReplayTimeline` directly. Each build is
   still its own `buildTimeline` remote-cache fill under its own `measureOpenF1Usage`, so the
   shared cache gets filled and the usage line is logged as before. This needs no Vercel
   setting. What we give up:
   - The `/api/replays/<key>` response and CDN entry aren't warmed. A visitor's first request
     runs the route once and reads the timeline from the remote cache: a function invocation,
     not an OpenF1 build.
   - The build runs inside the cron's own invocation, so one still running at the run's end is
     lost. `COLD_BUILD_ALLOWANCE_MS` stays at 60 s: a cold build normally takes about 20 s.
   - Each run reads every cached race's timeline (0.5-0.7 MB each) from the Runtime Cache into
     the cron function, where the old CDN or ISR hit was cancelled unread. That's tens of MB a
     day, well inside the run's time.
3. **Cached vs built: counted with a process-wide counter of OpenF1 requests sent**
   (`openF1RequestCount()`), not timed. A visitor's build running in the same instance at the
   same moment can make a cached race look cold. That only adds a 40 s wait, which errs on the
   safe side. In the other direction, a page filling the same timeline at that moment (Next
   shares in-flight fills, and pages count in their own copy of the counter) can make a race the
   cron waited on look cached, so the gap is skipped. A stale remote-cache entry that rebuilds in the background after it's served can
   look cached (the old `STALE` header counted it as built). The next race may then start
   without the gap, but both still go through the process-wide 30-a-minute throttle.
4. **A rejected replay isn't caught by the cron.** `getReplayTimeline` turns every failure into
   `failed` except Next's control-flow errors, which it rethrows on purpose. The cron route is
   never prerendered, so none should arrive there.
5. **The optional requests' retries are not bounded at all beyond the client's 3 per request.**
   There are only two such requests, so the worst case is 6 retries more than today.
