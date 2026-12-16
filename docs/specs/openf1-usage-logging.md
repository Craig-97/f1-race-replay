# OpenF1 usage logging

Status: Approved
Branch: `chore/openf1-usage-logging`

## Why

Audit item DP-02 (`docs/audit/report.md`): production logs only show warnings, errors and the cron
summary, so nobody can tell how many OpenF1 requests a refresh costs, how often builds run cold,
or how often OpenF1 answers 429. Every later audit fix (SV-01 to SV-08) claims a request saving
that these logs will prove. Visitors see nothing; it keeps the free API usable for them.

## Scope

In:

- One log line per cache fill that sent OpenF1 at least one request: what was filled, how it
  ended, how long it took, requests, retries, 429s and kilobytes downloaded (decoded body size).
- One warning line per 429 response, naming the fill it belongs to.
- Covers every cached getter that calls OpenF1 directly: the replay timeline build, seasons,
  race results, standings and fastest laps.

Out (not this time):

- A shared rate limiter (SV-07), dashboards, log drains or metrics services.
- Logging cache hits (they cost OpenF1 nothing).
- Time spent queued in the throttle.

## How it works

No visible change. On the server:

1. `src/lib/openf1/usage.ts` holds an `AsyncLocalStorage` with a usage counter.
   `measureOpenF1Usage(work, { scope, key, outcome })` runs `work` with a fresh counter, then logs
   (if it sent a request) and returns or rethrows the result.
2. The OpenF1 client (`createOpenF1Fetch` in `client.ts`) records every attempt in the current
   counter: one request each, a retry for each attempt after the first, a 429 (plus a warning
   line), and the response body's size. Outside any measurement it records nothing.
3. Counters don't nest: each measured getter gets its own, so a season refilled inside a replay
   lookup is logged as its own `season` line, not added to the timeline.
4. Line formats (JSON after a fixed prefix, like the cron's `Replay pre-build` line):

   ```
   OpenF1 usage {"scope":"timeline","key":9165,"outcome":"built","ms":8123,"requests":14,"retries":0,"rateLimited":0,"kb":59802}
   OpenF1 rate limited {"scope":"timeline","key":9165,"endpoint":"location","attempt":1,"retryAfter":"5"}
   ```

   `outcome` for a timeline: `built`, `built-incomplete` (kept for hours while settling),
   `unavailable` or `error`. For the other getters: `ok` or `error`. A 429 outside any
   measurement still warns, with no scope or key.

## Motion

None.

## Data and rendering

- No new OpenF1 requests, no change to any request, cache lifetime or tag.
- Measured scopes: `timeline` (`buildTimeline` in `replay.ts`), `season` (`getSeason`),
  `race-result` (`getRaceResult`), `standings` (`getRaceStandings`), `fastest-laps`
  (`getFastestLaps`). The measurement runs inside each `'use cache'` body, so it logs whenever
  the cache actually refills, including background refreshes and `next build`.
- Route rendering is unchanged; the build's route table must match master's.

## Stages

1. **Usage counter and client recording** (server): `src/lib/openf1/usage.ts`, `client.ts`,
   the `openf1` barrel, tests.
2. **Measure the cached getters** (server): `replay.ts`, `season.ts`, `raceResult.ts`,
   `raceStandings.ts`, `fastestLaps.ts`, tests.

## Acceptance criteria

- **AC1** A cold timeline build logs exactly one `OpenF1 usage` line with `scope` `timeline`, the
  session key, its outcome, duration in ms, and request, retry, 429 and kilobyte counts that
  match what the client sent and received.
- **AC2** Each refill of a season, race result, standings or fastest laps entry that sends a
  request logs one `OpenF1 usage` line with its scope and key; a fill that sends none logs
  nothing.
- **AC3** Every 429 response logs one `OpenF1 rate limited` warning with the endpoint, attempt
  number, `Retry-After` value and, inside a measurement, its scope and key.
- **AC4** Concurrent measurements count only their own requests.
- **AC5** A measured fill that throws logs `outcome: "error"` with the counts so far, and the
  error still reaches its caller unchanged (so `NotReplayableError` and `failed` handling are
  unaffected).
- **AC6** No new OpenF1 requests, and the build's route table (rendering and lifetimes) is
  unchanged.

## QA notes

- Retries after network errors and 5xx count as requests and retries; the final failure still
  throws `OpenF1Error`.
- A 404 "No results found." counts as a request with its small body.
- Empty-list filters return `[]` without a request and record nothing.
- Location batch retries in `raceLocation.ts` are separate requests and must all be counted.
- Two builds at once (e.g. cron plus a visitor) must not mix counts.

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

2026-12-16 (settled by Claude; the user asked to skip the spec checkpoint):

- **Cover every cached getter, not only timeline builds.** SV-01 to SV-06 are about season and
  page refills as much as builds, so a timeline-only log couldn't prove them.
- **JSON after a fixed prefix**, matching the cron's existing `Replay pre-build` line, so Vercel's
  log search and any later log drain can both use it.
- **Count inside the `'use cache'` bodies**, not around `getReplayTimeline`: a stale refresh runs
  in the background after the response, so only the body sees it.
- **Add the size downloaded.** The audit measured `/` at ~63 MB an hour; it costs one counter.
  Logged as whole kilobytes of decoded body (code review: `mb` to 0.1 showed 0 for every fill
  but a timeline). Not gzipped transfer size, which the client can't see.
