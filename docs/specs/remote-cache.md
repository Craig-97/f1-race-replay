# Remote cache for the expensive data (SV-04)

Status: Approved
Branch: `fix/remote-cache`

## Why

Every expensive result (seasons, replay timelines, results, standings, fastest laps, the landing
preview) lives in per-instance memory, and Vercel gives each deployment its own ISR cache. After a
deploy, or on a new instance, the first visitor to an older race waits 11-19 s while we spend 13-29
OpenF1 requests rebuilding what we already had. Moving those six functions to the shared remote
cache makes that first visit a cache read.

## Scope

In:

- `'use cache: remote'` for `getSeason`, `buildTimeline`, `getOpeningLap`, `getRaceResult`,
  `getRaceStandings` and `getFastestLaps`, with every `cacheLife` / `cacheTag` decision unchanged
  (DC-01's `resultMayChange` / `cachedResultMayChange`, RB-02's `partial`).
- `getOpeningLap` keeps its excerpt for hours while the race's result may still change, like the
  timeline it's cut from.
- `getBuiltRace` moves from the results layout into `src/lib/data/builtRace.ts`.

Out (not this time):

- Cheap wrappers over `getSeason` (`getRace`, `getLatestRace`, `getSeasonYears`,
  `getRaceBySessionKey`) and `getBuiltRace` stay in memory: their misses now read the remote
  seasons, so they cost no OpenF1 requests.
- The cron's pacing (`COLD_BUILD_GAP_MS`) stays as it is; fewer requests per build only make it safer.
- Setting `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` in Vercel: an account setting the user owns.

## How it works

No visible change. A visitor opening an older race after a deploy gets it from the remote cache
instead of waiting for a rebuild.

## Motion

None.

## Data and rendering

- OpenF1 calls are unchanged. Only where results are stored changes.
- Remote entries hold the same RSC-serialised values: seasons ~9-10 KB, a timeline 0.5-0.7 MB
  (the longest race, Melbourne 2023 with three red flags, is 699 KB), well inside Vercel's 2 MB
  Runtime Cache item limit.
- Route rendering and lifetimes are unchanged (the build's route table is identical).

## Stages

1. **Remote cache** (server): the directive on the six functions, `getOpeningLap`'s settling
   lifetime, `getBuiltRace` moved, doc comments and a `next.config.ts` note on what keeps keys
   stable. Tests for the opening lap lifetimes and the built race.

## Acceptance criteria

- **AC1** The six functions use `'use cache: remote'`; their `cacheLife` / `cacheTag` calls are
  unchanged.
- **AC2** `getOpeningLap` caches an excerpt for `hours` while `cachedResultMayChange` holds for its
  race, when the timeline is `partial`, or when the race lookup finds nothing; `max` otherwise; a
  missing timeline stays an hour.
- **AC3** `getBuiltRace` lives in `src/lib/data`, keeps `'use cache'` + `cacheLife('max')` around
  `getLatestRace()`, and the layout imports it from `~/lib/data`.
- **AC4** With a durable remote handler and a stable encryption key, a clean rebuild (stand-in for
  a deploy) makes no OpenF1 requests for data already stored, and an older race's replay is served
  without OpenF1 requests on the new build.
- **AC5** typecheck, lint, format, tests and the build pass, with the same route table.

## QA notes

- A remote entry that holds a nested failure (a 429 inside `getRaceResult` read by standings) is
  stored by Next with the default profile (revalidate 15 min). The same happens in memory today;
  with remote it is shared. Check it self-heals.
- Dev uses no durable entries (`durableUseCacheEntries` is off in dev).

## Screenshots

None: no visible change.

## Open questions

1. **Keep the wrappers (`getRace`, `getLatestRace`, ...) in memory?**
2. **How does `getOpeningLap` know the result may change?**
3. **Where does `getBuiltRace` go?**
4. **Will entries survive a deploy?**

## Decisions

2026-12-17, settled by the builder (standing rule: no spec checkpoint):

1. In memory. They only read seasons, which are now remote, so a miss costs a remote read. Each
   remote entry costs a network round trip and Runtime Cache storage.
2. It reads the race through `getRaceBySessionKey` (cached, already read by `getReplayTimeline`)
   and uses `cachedResultMayChange`, the rule for data built from another cached entry: the
   timeline it reads may be a day-old copy of a settling build. Changing `ReplayResult` instead
   would touch the replay route's tests, which another session owns.
3. Its own file, `src/lib/data/builtRace.ts`, not `season.ts`: the race page tests mock
   `~/lib/data/season` with only `getRace` and `getLatestRace`, so a `getBuiltRace` there would
   vanish in those tests.
4. Measured in the installed 16.5.0 code: keys are
   `[function ID, args, [code hash, Next version]]` plus a hash of the env vars the code reads.
   The function ID is salted with the Server Actions encryption key, so entries survive a deploy
   only while that key is the same. Without `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` it comes from the
   build cache's `.next/cache/.rscinfo` and is replaced every 14 days. The bundled docs say remote
   entries never survive a deploy; that text predates durable entries. Vercel's own handler may
   still scope entries per deployment: check on two preview deploys.
