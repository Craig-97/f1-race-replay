# SV-08: An OpenF1 outage multiplies requests

Status: Approved
Branch: `fix/outage-request-budget`

## Why

When OpenF1 struggles, the app pushes hardest: each request is tried 4 times, each location batch
twice, then each driver alone. A total location outage makes one timeline build queue 128
requests, which keep going after the build has given up. A build should stop asking quickly and
send nothing once it has ended.

## Scope

In:

- A per-fill retry budget, a per-fill deadline and cancelling a fill's queued and in-flight
  requests when it ends, all through the existing `measureOpenF1Usage` scope.
- The throttle drops a cancelled task from its queue without using a slot.
- `getRaceLocation` splits a batch into single drivers only on a 422, with no second batch try.
- The browser's replay retries: 2 instead of 3.

Out (not this time):

- SV-07 (a limiter shared between instances): not made trivial by this change.
- Other `src/lib/data/*` files and `src/lib/season/*` (another session), components.

## How it works

No visible change. Server behaviour:

1. Every fill already runs inside `measureOpenF1Usage` (timeline, season, results, standings,
   fastest laps). Its scope now also holds an `AbortController` and a retry budget.
2. The client reads the current fill. A failure (422, 5xx, network failure) is retried only
   while the request has retries left (3, as now) **and** the fill has some left (12 per fill).
   Without budget it returns the last answer or throws, as a last try does now. A 429 uses only
   the request's own 3: OpenF1 is up and says when to come back.
3. When the fill ends (resolved or thrown) or reaches its deadline (150 s), the controller aborts:
   requests still queued in the throttle are dropped without being sent, an in-flight download
   is aborted, a retry wait ends at once, and each of them rejects with an `OpenF1Error`.
4. `getRaceLocation` asks for 5 drivers per request. A batch whose request ends in a 422 (after
   the client's retries) is asked for one driver at a time; any other failure fails the build.
5. Requests outside a fill (none in the app today) keep today's behaviour: 3 retries, no deadline.

## Motion

None.

## Data and rendering

No route, cache lifetime or payload changes. `src/lib/openf1/usage.ts` holds the fill scope,
`client.ts` reads it, `throttle.ts` gains cancellation. The usage log line is unchanged. It is written as
the fill ends, so it counts every request that answered (or failed) within the fill; a queued one
dropped at the end was never sent, and one in flight when the fill ends settles after the line.

## Stages

1. **Fill budget and cancellation** (server): `throttle.ts` (signal), `usage.ts` (controller,
   budget, deadline), `client.ts` (use them), with tests.
2. **422-only split** (server): `src/lib/data/raceLocation.ts` and its tests, plus the outage test
   (`raceLocationOutage.test.ts`) with before and after numbers.
3. **Browser retries** (server/lib): `src/lib/replay/query.ts`, its test and `useReplayTimeline`'s test.

## Acceptance criteria

- **AC1** A total location outage (every location request 503, 22 drivers) sends at most 20
  requests in one fill (128 before), and none after the fill has failed.
- **AC2** The same with every request answering 422 (singles included): at most 20 (128 before).
- **AC3** A fill spends at most 12 retries of failures in all; each request still retries at most
  3 times; a 429's retries come from the request's 3 only. A 429 location outage sends at most 20.
- **AC4** When a fill ends, its queued requests are never sent and its in-flight ones are
  aborted; another fill's requests on the same throttle are unaffected.
- **AC5** A fill reaching its 150 s deadline fails with an `OpenF1Error`, cancelling its requests.
- **AC6** A location batch failing with a 422 is split into single drivers; a 5xx, network or
  other failure is not split and fails the build. A batch is no longer asked twice.
- **AC7** The usage line still logs requests, retries, 429s and kB, and bad-row tolerance (RB-04)
  still skips stray rows.
- **AC8** The replay query retries a 429/5xx/network failure twice (30 s, then 90 s) and never a
  404, 409, other 4xx or version mismatch.

## QA notes

Nested fills (each has its own budget and controller; an inner one ending doesn't cancel the
outer's requests). A throttled task cancelled while it's waiting on `minGap` or the per-minute
window. A 429 with a long `Retry-After` while the fill ends. Concurrent fills sharing the app's
throttle.

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

Settled 2026-12-17 under the standing rule to settle open questions without stopping:

1. **Budget or deadline?** Both. A retry budget per fill bounds an outage; the deadline
   (150 s) is a safety net just under Next's build-time fill timeout (90% of the 180 s
   `staticPageGenerationTimeout` = 162 s) and well under the route's 300 s `maxDuration`.
2. **Where the scope lives:** in `measureOpenF1Usage`, which already wraps every fill, so no
   other data file changes.
3. **Batch second try:** dropped. The client already retries 422 three times.
4. **Browser retries:** failures are never cached, so each retry starts a whole new build. A
   bounded build failing fast makes a quick retry cheap, but an outage rarely clears within
   seconds. 2 retries at 30 s and 90 s keep the ~2 minute window with one build fewer.
5. **429s and the budget:** a 429 spends no fill retries. The first build of this branch ran
   beside another session's build: one timeline spent 7 of its 8 retries on 429s and failed on a
   request's own limit. A healthy but busy OpenF1 mustn't fail builds the budget is meant for
   outages; the request's 3, the deadline and cancelling at the end still bound 429s.
6. **Budget size (review finding):** 12, not 8. Weather and pit stops are optional (RB-02) but
   their retries come from the same budget: both failing spend 6. Cancelling at the fill's end
   already stops a location outage after one batch's four tries, so a larger budget costs little
   (outages measured at 13, 14 and 16 requests for 503, 422 and 429). Letting optional requests
   skip the budget needs `assembleTimeline.ts`, another session's file: a follow-up.
7. **SV-07:** out of scope; the change doesn't make a shared limiter any easier.
