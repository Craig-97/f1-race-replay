# DC-04 red-flag check and review leftovers

Status: Approved
Branch: `fix/dc04-red-flag-check`

## Why

The replay's red-flag rules (`driverProgress.ts`, `positionGlitches.ts`) had only been checked
against synthetic data. DC-04 asks for #36's real-race check over a real red-flagged race. The
same PR clears the review leftovers from #30, #34 and #36 and the cron summary mislabel.

## Scope

In:

- A recorded, trimmed São Paulo 2023 fixture (red flag on lap 2, standing restart), its recording
  script, and a test running `raceInvariantProblems` on it end to end through
  `getReplayTimeline`.
- Any replay bug it turns up, fixed with a test.
- #34 nits: `circuits.test.ts` `z: 0`; season `ResultStatus` → replay `FinishStatus`;
  `useIsHydrating` comment.
- #30 nits: `currentYear` once (already done by #35; nothing to change) and the short doc line in
  `circuits.mts`.
- Cron summary: a race read from the cache while an earlier race's background rebuild sends
  requests logs as `cached`, not `built`.
- #36 nits in `scripts/checks/lifetimes.mts`: malformed `t0` / duration and a null manifest route
  end with the skip hint (or an unknown end), a CLI test for the season boundary, and a warning
  that says when the session key couldn't be read from the HTML.

Out: `excerpt.ts`, `CircuitOutline`, the replay page, `package.json`, e2e (other sessions).

## How it works

No visible change, except the one fix the fixture turned up: OpenF1 lists the lap-1 start of a car
that never finished lap 1 before a red flag at the restart (2023 São Paulo: Albon and Leclerc at
17:31, 28 minutes after lights out). `lapStarts` in `build.ts` now starts every car's lap 1 at
lights out, so the timeline no longer says those cars began lap 1 at the restart.

## Motion

None.

## Data and rendering

- `scripts/data/redFlagFixture.mts` asks OpenF1 for session 9205 once (~14 requests, 3 s apart):
  five cars (1, 4, 14 finishers; 23 out on lap 1; 16 did not start), every row up to the leader's
  lap 11 start, finishers' `number_of_laps` set to 10, location with the middle of each run of
  repeats dropped. Writes `src/test/fixtures/redFlagRace.json` (~330 KB).
- `ReplayResult` gains an optional `builtAt` (epoch ms the cache entry was made). No route,
  cache lifetime or tag changes.

## Stages

1. **Red-flag fixture and check** (server): script, fixture, `stubRecordedRace` in
   `src/test/openf1Stub.ts`, `src/lib/data/redFlagRace.test.ts`, the `lapStarts` fix and its
   test in `build.test.ts`.
2. **Leftovers** (server): the nits, `builtAt` and the cron summary, the lifetime check.

## Acceptance criteria

- **AC1** The recorded race builds through `getReplayTimeline` with one red period (17:06:35 to
  17:27:51) and `positionQuality` `good`.
- **AC2** `raceInvariantProblems` returns nothing for it: unique places, no backwards movement,
  lap starts near the line, through the red flag and the restart.
- **AC3** The finishers' progress holds within 5 m while parked in the pit lane under the red
  flag.
- **AC4** Every car's lap 1 starts at lights out, including cars OpenF1 lists from the restart;
  a lap-1 retirement still has progress until it stops, a non-starter none.
- **AC5** The fixture is committed, tests never reach OpenF1, and the script documents how it
  was made.
- **AC6** `circuits.test.ts` samples are typed `LocationSample` without `z`; one result-status
  type (`FinishStatus`); the `useIsHydrating` comment and the `circuits.mts` doc line are whole.
- **AC7** A race read fresh from the cache counts as `cached` even when requests were sent while
  it was read; a race built by its read, or served stale, counts as `built`; entries without
  `builtAt` fall back to the request count. The gap timing is unchanged.
- **AC8** The lifetime CLI: a timeline body whose `t0` / duration don't make a time gives an
  unknown end (warning, exit 0); a malformed manifest route fails with the
  `SKIP_LIFETIME_CHECK=1` hint; a missing session key in the HTML is named in the warning; the
  season-boundary switch (uncommitted pages, committed route) warns and passes.

## QA notes

The fixture is trimmed: the invariants run to the leader's lap 10, not the flag. Check the stub
returns OpenF1's "No results found." for other sessions, and that the test fails if the
`lapStarts` fix is reverted.

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

- 2026-12-17: São Paulo 2023 over Australia 2023 (three red flags late in the race) and Mexico
  2023 (lap 34): its red flag is on lap 2, so trimming the end keeps the fixture small (40
  minutes) while keeping the stop, the pit-lane wait and the standing restart.
- 2026-12-17: trim by cutting the race after the leader's lap 10 rather than cutting laps out of
  the middle: lights out and lap 1 must stay real for the window and lap anchoring.
- 2026-12-17: the lap-1 fix goes in `lapStarts` (lap 1 always at lights out) rather than
  ignoring lap-1 starts after a red flag: OpenF1 gives every car the same lap-1 start, and lap 1
  is the one lap the anchoring already ignores.
- 2026-12-17: the cron gets `builtAt` on the cached answer rather than inferring it from
  `staleAt` and the lifetimes: exact, and one field.
