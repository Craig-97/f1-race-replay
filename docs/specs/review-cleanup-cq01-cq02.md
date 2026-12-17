# Review leftovers, CQ-01 and CQ-02

Status: Approved
Branch: `chore/review-cleanup-cq01-cq02`

## Why

Review nits from PRs #17, #21, #29, #30, #32 and #33, plus the audit's CQ-01 (the barrel-import
rule in CLAUDE.md) and CQ-02 (comments that are no longer true). Nothing a visitor sees changes;
the code, docs and tooling say what they do.

## Scope

In:

- **#17:** reword the session-key comment in `src/app/api/replays/[sessionKey]/route.ts`; merge
  its test's two 404 `it.each` tables (no key twice).
- **#21:** `buildOutline`'s doc says "distinct" where `dropDuplicates` only drops consecutive
  repeats; `thinRaceEdges.test.ts` drops the audit ID and its test titles say the same; the
  OpenF1-from-the-fixture setup it shares with `notReplayable.test.ts` moves to one helper in
  `src/test`.
- **#33:** `scripts/qa/shots.mts` waits for `load`, then for no `[aria-busy="true"]`, then for
  an optional per-shot `ready` selector, instead of `networkidle`.
- **#32:** `LiveRaceHero.test.tsx` stubs `fetch`; the `checks.yml` concurrency comment matches
  what the setting does.
- **#29:** `seasons.yml` doesn't reopen a closed bot PR with the same file, and ignores a fork's PR
  from a branch with the same name.
- **#30:** `circuits.mts` computes the current year once, and the short doc-comment line is
  rewrapped.
- **CQ-02:** the cold-build request count in `prebuildReplays.ts`, "about 30" in the server-side
  skill, "canvas playback" in CLAUDE.md, comments past 100 columns in the files this PR may touch.
- **CQ-01:** CLAUDE.md's barrel rule states the replay exception the ESLint rule enforces.

Out (not this time):

- `src/lib/data/replay.ts`, `src/lib/replay/build.ts`, `decode.ts`, `openf1/schemas.ts`,
  `openf1/client.ts`, `season/status.ts`, `data/buildClassification.ts`, `src/hooks/**` and
  `formatGap` files: the CQ-03/CQ-04 session owns them, including their long comments (the
  CQ-02 `replay.ts` row too).
- New test files: the TS-01 session adds those.

## How it works

No visible change. Tooling: `npm run shots` gets a `ready` field per shot (a Playwright selector
to wait for, up to 90 s, after the page's skeletons have gone).

## Motion

None.

## Data and rendering

None.

## Stages

1. **Cleanup** (server + app + tooling): every item above, one commit.

## Acceptance criteria

- **AC1** `route.ts`'s key comment says padded keys would store a race again and 8+ digit keys
  are races that don't exist; `route.test.ts` has one 404 table with no repeated key.
- **AC2** `buildOutline`'s doc fits 100 columns and says "20 samples after dropping consecutive
  repeats" (or equivalent); `thinRaceEdges.test.ts` has no audit ID and no "distinct" claim that
  isn't true.
- **AC3** `thinRaceEdges.test.ts` and `notReplayable.test.ts` share one OpenF1 fixture helper;
  every test still passes.
- **AC4** `shots.mts` no longer uses `networkidle`; a replay page shot with
  `"ready": "role=button[name='Play']"` completes against the dev server.
- **AC5** `LiveRaceHero.test.tsx` stubs `fetch` and nothing reaches the fetch guard.
- **AC6** `checks.yml`'s comment states only what its concurrency setting guarantees.
- **AC7** `seasons.yml` skips when the bot's branch already holds this file and has no open PR
  (closed), and ignores cross-repository PRs; still no stored token, master only, actions pinned.
- **AC8** `circuits.mts` reads the current year once; its doc comment has no short line.
- **AC9** The request counts and "canvas" claims match today's code; no comment line past
  100 columns in the files this PR touches (owned-elsewhere files excepted).
- **AC10** CLAUDE.md's import rule names the replay barrel exception and agrees with
  `eslint.config.mjs`.
- **AC11** typecheck, lint, format:check, vitest and build pass; the PR's `checks` run is green.

## QA notes

- The seasons script must still open a PR when the branch is missing, and update an open one.
- `shots.mts` with no `ready` on a page with no skeleton still works (calendar, race page).

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

2026-12-17, settled by the builder under the user's standing rule (no spec checkpoint):

1. **#17's hard-to-read test title** is already gone from `prebuildReplays.test.ts` on master
   (the suite was rewritten in #25); nothing to do.
2. **CQ-02 `prebuildReplays.ts`:** the 50 s fill and the example domain are gone since #17/#25,
   and SV-05 (committed seasons searched first) brought a cold build back to 13-14 requests for
   the race plus up to 4 for an uncommitted season: the "~14-18" figure is right again. Only the
   wording is sharpened to say when the season lookup costs requests.
3. **CQ-01:** the audit suggested importing a light component by its folder. #24 did it another
   way, moving the replay link to its own `links` group and banning the replay barrel elsewhere
   with ESLint. CLAUDE.md states that rule rather than a folder-import exception.
4. **#21 shared setup:** the helper also serves `notReplayable.test.ts` (the nit names it); that
   file only swaps its local copy for the import.
5. **#33 ready signal:** pages' skeletons carry `aria-busy="true"`, so shots wait for those to go,
   then for the shot's `ready` selector. The replay map has no skeleton of its own while the
   timeline loads, so replay shots name the Play button.
6. **#29 closed PR:** if the bot's branch already holds this file and no PR is open, the PR was
   closed: skip with a log line saying to delete the branch to have it opened again. One check
   covers both "open with this file" and "closed with this file".
