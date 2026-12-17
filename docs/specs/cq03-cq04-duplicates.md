# CQ-03 + CQ-04: small duplicates, unused fields and exports

Status: **Approved** (audit fix; checkpoints skipped by the user's standing rule)

Audit items CQ-03 and CQ-04 (`docs/audit/report.md`), plus the review nits left on #20 and #31
in the same files. Server-side and shared-lib work only; no UI changes, so no screenshots.

## Changes

### CQ-03: one copy of each duplicate

1. **Result status.** `resultStatus` (`src/lib/data/buildClassification.ts`) and `finishStatus`
   (`src/lib/replay/build.ts`) become one `resultStatus` in `src/lib/replay/resultStatus.ts`,
   exported from the replay barrel (browser-safe: it only takes the `SessionResult` type).
2. **Sector sum.** `sectorSum` (`build.ts`) and `sumOf` (`decode.ts`) become one `sectorSum` in
   `src/lib/replay/sectors.ts`, imported directly by its two siblings (not in the barrel).
3. **Hydration check.** The two `subscribeNothing` + `useSyncExternalStore` pairs
   (`usePreviewPlayback`, `useStandingsAutoplay`) become one hook, `useIsHydrating`
   (`src/hooks/useIsHydrating/`), true during server rendering and hydration. The preview uses
   `!useIsHydrating()`.
4. **`SETTLING_MS`.** Only one is left: `data/replay.ts` already uses `RESULT_FINAL_AFTER_MS`
   (3 days), so the two no longer share a name. The remaining one in `season/status.ts` (24 h,
   how long a pending race is still expected to finish) matches `isSettling`, which reads it, and
   `scripts/data/circuits.mts` (the cleanup session's) imports it: it keeps its name, and its
   comment now says what it isn't (`RESULT_FINAL_AFTER_MS`).
5. **`formatGap`.** The season's (`season/resultTime.ts`, "+12.594s") becomes `formatResultGap`;
   the replay tower's ("+1.2") keeps `formatGap`.

### CQ-04: unused fields and exports

1. **Schemas** (`src/lib/openf1/schemas.ts`): stop validating and returning `broadcast_name`
   (drivers), `i1_speed` / `i2_speed` / `st_speed` (laps, the `speeds` field) and location's `z`.
   Zod strips unknown keys, so a row missing any of them parses.
2. **Measured:** parsing 450,000 synthetic location rows takes a median 327 ms with `z` and
   268 ms without (7 runs after warm-up, zod 4): about 60 ms (18%) less per race build.
3. **Exports:** `LEAD_IN_MS` (`replay/window.ts`) is used only in its own file, so it stops being
   exported. `STEP` (`track/outline.ts`) and `simplify` (`track/geometry.ts`) are also used in
   one file each, but `src/lib/track/**` belongs to the cleanup session this batch: left for it
   (noted in the shared session notes).
4. RB-04's bad-row tolerance is untouched; its tests keep passing.

### #20 nits (`src/lib/openf1/client.ts`)

1. The "n of N rows bad" error names the request URL, as the warning already does.
2. `badRowAllowance(total, share)` becomes `badRowAllowance(total, { share })`.

### #31 nits (`src/lib/data/replay.ts`)

1. **`staleAt` comment.** It said `staleAt` is a little before Next counts the entry stale; it is
   a few ms after (Next stamps the entry before our `Date.now()`). Fix: subtract a 1 s margin, so
   it really is a little before, and say so.
2. **Doc comment placement.** `buildTimeline`'s comment moves back above the function, below the
   `TIMELINE_REVALIDATE_S` block.
3. **Background rebuild counted on the next race.** A stale race's background rebuild that
   outlasts the cron's 40 s gap sends its requests while the next race is read, so a fresh next
   race can log as `built`. The fix would be in `src/lib/cron/prebuildReplays.ts`, which the
   cleanup session owns, and it only affects the summary (it errs towards waiting). Documented on
   `ReplayResult`'s `staleAt`.
4. **"Kept for good"** in `replay.ts`'s doc comment: a final timeline is kept under `max`, which
   is rebuilt in the background when read 30 days after it was built. Reworded.

### CQ-05

`buildReplayTimeline` is not split: these changes swap one helper call in it and nothing else, so
there is no natural seam. Left as the audit says (split it when DC-02-style work goes there).

## Decisions

- `resultStatus` lives in `src/lib/replay`, not `src/lib/openf1` (server-only; the replay folder
  must stay browser-safe) or `src/lib/season` (it would need the openf1 schema type there).
  `ResultStatus` and `FinishStatus` stay as they are; they're the same union, so one function
  serves both.
- The season's `formatGap` is the one renamed: it has a single caller in its own file, while the
  replay's is used by a component.
- `REPLAY_VERSION` is not bumped: the timeline's shape doesn't change.
- Fields are dropped rather than made optional: nothing reads them.

## Acceptance criteria

1. One `resultStatus`, one `sectorSum`, one hydration hook; no `subscribeNothing`, `finishStatus`
   or `sumOf` left in `src`.
2. One `SETTLING_MS` (24 h, `season/status.ts`); its comment tells it apart from `RESULT_FINAL_AFTER_MS`.
3. `formatResultGap(12.594)` is "+12.594s"; the classification Time/Gap column is unchanged.
4. Driver, lap and location rows without `broadcast_name`, the speed fields or `z` parse; the
   parsed rows no longer carry `broadcastName`, `speeds` or `z`.
5. `LEAD_IN_MS` is not exported.
6. The too-many-bad-rows error message contains the request URL; RB-04 behaviour is unchanged.
7. `badRowAllowance` takes `(total, { share })`.
8. `staleAt` is 1 s before `fill start + revalidate`; comments in `replay.ts` match the code.
9. typecheck, lint, format:check, vitest and build pass.
