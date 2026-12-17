# CI checks, coverage and Node test environment

Status: Approved
Branch: `chore/ci-coverage-node-tests`

## Why

Audit items DP-01, TS-02 and TS-03. Nothing checks a pull request, so lint, formatting and tests
only run when someone remembers. Coverage is configured but its provider isn't installed. Every
test file starts jsdom, though most of them test pure logic.

## Scope

In:

- A GitHub Actions workflow running typecheck, lint, format check and tests on every pull request
  and push to master.
- `@vitest/coverage-v8` at the installed vitest version, and `npm run test:coverage` working.
- Vitest `projects`: pure-logic tests run in Node, the rest stay on jsdom.
- A guard so no test can reach the network (OpenF1 included).

Out (not this time):

- `next build` in CI (Vercel builds every push; CI must not spend OpenF1 requests).
- Coverage thresholds.
- Editing any test or app file under `src/lib`, `src/components`, `src/hooks` (other sessions own
  them).

## How it works

- `.github/workflows/checks.yml` runs on `pull_request` and `push` to `master`: checkout, set up
  Node from `.nvmrc` (24.21.0, matching `engines` and Vercel) with the npm cache, `npm ci`, then
  `npm run typecheck`, `npm run lint`, `npm run format:check`, `npx vitest run`. Read-only
  `contents` permission, a concurrency group that cancels superseded runs on the same ref, and a
  timeout. Actions are pinned by commit SHA with the version in a comment.
- `vitest.config.mts` keeps the shared options at the root and defines two projects with
  `extends: true`:
  - **node**: every `src/**/*.test.ts` except `src/hooks/**` (they `renderHook`) and
    `src/lib/preferences/**` (localStorage and storage events). Setup: `src/test/setup.ts`.
  - **jsdom**: everything else (`*.test.tsx`, hooks, preferences). Setup: `src/test/setup.ts`
    then `src/test/setupDom.ts`.
- `src/test/setup.ts` holds what both need: the `server-only` mock and the network guard.
  `src/test/setupDom.ts` holds jest-dom, the observer, `matchMedia` and `scrollIntoView` stubs and
  Testing Library's `cleanup`.
- The network guard replaces `globalThis.fetch` with one that rejects with a clear message. Tests
  that stub or spy on `fetch` are unaffected, and restoring mocks returns to the guard.
- Coverage reports `text-summary`, `text`, `json` and `html` over `src/**/*.{ts,tsx}`, excluding
  tests, `src/test` and type declarations.

## Motion

None.

## Data and rendering

None: no app code changes.

## Stages

1. **Coverage** (tooling): install `@vitest/coverage-v8@5.1.2` exactly; coverage `include`.
2. **Node environment** (tooling): split setup, add `projects`, network guard; time before and
   after.
3. **CI** (tooling): the workflow; CLAUDE.md Checks section.

## Acceptance criteria

- **AC1** `npm run test:coverage` completes and prints a coverage summary; no thresholds.
- **AC2** `@vitest/coverage-v8` is pinned to exactly the installed vitest version, and that
  version was published more than 7 days ago.
- **AC3** `npx vitest run` runs every existing test file once (159 files, 1,219 tests at the
  start), with the pure-logic folders (`src/lib/{replay,track,season,data,openf1,cron,cn}`,
  `src/state`, route handler tests, `.ts` helper tests beside components) in Node and the rest in
  jsdom. Total wall time drops.
- **AC4** A test that calls the real `fetch` fails with a message naming the URL; no test reaches
  OpenF1.
- **AC5** The workflow runs on pull requests and pushes to master, uses Node from `.nvmrc`, `npm
ci` with the npm cache, runs the four checks and not `next build`, and every action is pinned
  to a release at least 7 days old.
- **AC6** The workflow passes on this PR.
- **AC7** CLAUDE.md's Checks section names the CI workflow and `npm run test:coverage`.

## QA notes

- A new `.test.ts` that needs a DOM fails loudly in Node (`document is not defined`); CLAUDE.md
  says where such tests go.
- Files that already carry `@vitest-environment node` keep working.
- `npx vitest run <file>` and `npx vitest` (watch) still work with projects.
- Coverage output goes to `/coverage`, which is git- and prettier-ignored.

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

- 2026-12-17: Split by rule (`.test.ts` outside hooks and preferences runs in Node) rather than
  listing folders, so new pure-logic folders get Node automatically. `sound.test.ts` stays on
  jsdom by exclusion because its file belongs to another session.
- 2026-12-17: Pin actions by SHA: checkout v7.0.1 (2026-07-20), setup-node v7.2.0 (2026-12-02).
- 2026-12-17: Keep the existing `test:coverage` script (it already existed); add `text-summary`
  so the summary is easy to paste.
- 2026-12-17: A custom `LongestFirstSequencer` queues files longest first across both projects.
  Vitest's default queues one project after the other, so the node project's slow files started
  last and the split was no faster than one jsdom project. It drops the default's `groupOrder`
  and per-project ordering, which this config doesn't use.
- 2026-12-17: `overrides` pins four of coverage-v8's dependencies
  (`@vitest/istanbul-lib-coverage` and `-report` 2.1.1, `ast-v8-to-istanbul` 1.0.8, `js-tokens`
  10.0.2) to their newest releases over a week old. Drop the block once the next coverage-v8
  upgrade is due and the newer releases are over a week old.
- 2026-12-17: Guard against the network in the shared setup rather than auditing mocks file by
  file, so a future test can't slip through either.
