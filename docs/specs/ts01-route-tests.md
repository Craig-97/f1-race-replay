# TS-01: tests for the expensive behaviour

Status: Approved
Branch: `chore/ts01-route-tests`

## Why

Each layer is unit-tested, but nothing counts a whole route's OpenF1 requests or checks the
lifetime a route ends up with. That's how SV-01, SV-02, SV-03 and SV-05 shipped. These tests fail
when a change adds requests to a cold route or shortens a finished race's lifetime.

## Scope

In:

- A check over the real build's prerender manifest: finished race pages, their tabs, the replay
  page and the replay API keep 30 days; the 404 page is static; the latest race's routes are
  hourly while it settles and 30 days once it's final.
- Request counts through the real data layer (real getters, client, Zod, measured fills), with
  only `fetch` replaced: a cold race page and its tabs, a cold 2023 replay, and a build's worth of
  fills.
- A real-race invariant check (unique places, no backwards movement, lap starts near the line)
  over a timeline built end to end from a fixture race.

Out (not this time):

- Anything already unit-tested by earlier PRs: weather 503 (RB-02), the cron carrying on (RB-01),
  padded keys (SV-09), missing laps (DC-02), Safety Car starts (DC-03).
- DC-04 (red flags with real data): the repo's fixtures hold no red-flagged race (the OpenF1
  fixtures are a few schema rows each; the replay fixture is a synthetic 3-car race with a VSC).
  Per the brief, none is fetched. The invariant helper takes any timeline, so DC-04 is one call
  once a recorded red-flag race is committed.
- Changing app code, existing tests or CI.

## How it works

No visible change.

### 1. Lifetimes: `scripts/checks/lifetimes.mts` (+ `postbuild`)

- Reads `.next/prerender-manifest.json` after `next build`. The prerendered race under
  `/races/<year>/<slug>` (not a `[param]` fallback) is the latest race.
- Its end time comes from `src/data/seasons.json` when its season is committed, else from its
  prerendered replay timeline (`.next/server/app/api/replays/<key>.body`: `t0 + duration`, which is
  before `date_end`, so a margin is added).
- **Final** (5 days and an hour past the end: 4 days, plus a day for a stale `hours` entry the
  build may read, plus an hour for the build's own clock; 6 h more for an estimated end): the race page, its two tabs, the replay page and
  `/api/replays/<key>` must be 30 days (`2592000`). The race page and the replay page fail the
  build; the tabs and the replay API only warn, because OpenF1 data still missing (no standings,
  no timed laps, weather failing) legitimately keeps them hourly.
- **Settling** (under 3 days less an hour): every one of them must be an hour or less.
- Between: either is accepted (the timeline goes long at 3 days, the race lookup at 4). The
  margins only widen this window, so timing alone can't fail a legitimate deploy.
- `/_not-found` must be static (`initialRevalidateSeconds: false`).
- `"postbuild": "tsx scripts/checks/lifetimes.mts"`: npm runs it after every `npm run build`,
  locally and on Vercel (which runs the `build` script), so a regression fails the preview build.
  `SKIP_LIFETIME_CHECK=1` skips it in an emergency. CI doesn't build, so CI runs only the check's
  logic tests (`scripts/checks/lifetimeRules.test.ts`, `scripts/checks/lifetimes.test.ts` (the CLI), synthetic manifests).

### 2. Request counts: `src/lib/data/coldRequests.test.ts`

- `src/test/fixtures/openf1Race.ts` turns the synthetic replay race (`replayRace.ts`) into raw
  OpenF1 rows (snake_case, ISO times) for any race: session and meeting keys rewritten, times
  shifted to its start. Plus standings rows for both meetings and a fourth driver in the standings
  who didn't race (so the absent-driver lookup runs, as in most real races).
- `fetch` serves those rows by endpoint. `'use cache'` is inert under Vitest, so the test
  emulates a cold cache: the data modules other modules import are memoized on their arguments
  (`src/test/memoize.ts`), and the two module-internal cached fills (season, timeline) count once
  per `scope` + `key` from their `OpenF1 usage` lines. It also asserts every request falls inside
  a measured fill, so an unmeasured request can't slip past the count.
- Clock frozen at 2026-12-16, when every season is committed: no season requests.

### 3. Real-race check: `src/test/raceInvariants.ts` + `src/lib/data/fixtureRace.test.ts`

- A helper that decodes a timeline and checks every second: no two running cars report one place for over 10 s,
  distance never goes backwards (beyond rounding), and each lap starts within a few metres of the
  line.
- Run over the timeline `getReplayTimeline` builds from the fixture race through the real client.

## Motion

None.

## Data and rendering

None changes. Routes checked (from the build): `/races/<y>/<slug>`, `/championship`,
`/fastest-laps`, `/replay`, `/api/replays/<key>`, `/_not-found`.

## Stages

1. **Fixture race and invariant check** (server): `src/test/fixtures/openf1Race.ts`,
   `src/test/raceInvariants.ts`, `src/lib/data/fixtureRace.test.ts`.
2. **Request counts** (server): `src/lib/data/coldRequests.test.ts`.
3. **Lifetime check** (server): `scripts/checks/lifetimes.mts`, `scripts/checks/lifetimeRules.ts`
   (pure logic), `scripts/checks/lifetimeRules.test.ts`, `scripts/checks/lifetimes.test.ts` (the CLI), `package.json` `postbuild`.

## Acceptance criteria

- **AC1** A cold race page (layout + classification) sends exactly 2 OpenF1 requests; opening
  Fastest laps then adds 2 and Championship 3.
- **AC2** A cold 2023 replay (page + API) sends exactly 10 requests for the 3-car fixture (9 + one
  location batch) and 0 season requests, also while a new (uncommitted) season is running.
- **AC3** A build's worth of fills (every `generateStaticParams`, `/`, each season page, the latest
  race page, its tabs, its replay page and replay API) sends exactly 13 requests, every one inside
  a measured fill.
- **AC4** The fixture race's timeline passes the invariant check; each invariant has a test that
  fails on a timeline breaking it.
- **AC5** `npm run build` runs the lifetime check and it passes on master's build; a manifest with
  a final race page at 1 hour, or a 404 page with a lifetime, fails it (logic tests).
- **AC6** All new tests run in CI's vitest (node project); typecheck, lint and format pass.

## QA notes

- A season not committed (latest race's year missing from seasons.json): end time from the
  timeline body.
- Replay API listed as `0` (the latest timeline didn't build): warn, don't fail.
- No race prerendered: fail with a clear message.

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

- 2026-12-17: the lifetime check runs as `postbuild`, not as a vitest test over `.next`: a test
  that skips without a build passes silently in CI, while `postbuild` runs on every `npm run build`
  including Vercel's preview builds. Its logic is unit-tested in CI.
- 2026-12-17: only the race page and replay page fail the build when final; the tabs and replay API
  warn, since missing OpenF1 data keeps them hourly by design and shouldn't block a deploy. A
  regression in the shared layout or not-found (SV-02, SV-03) still fails through the race page.
- 2026-12-17: `'use cache'` is emulated by memoizing the cached modules' exports on their
  arguments, plus counting the two module-internal fills once per scope and key, not by
  transforming the directive: it needs no change to the Vitest config. Scope and key alone missed
  a regression where two entries differ only in `final`.
- 2026-12-17: DC-04 is not covered: no red-flagged race in the fixtures, and none is fetched.
