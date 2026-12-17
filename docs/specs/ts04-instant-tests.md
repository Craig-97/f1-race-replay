# TS-04: instant() tests

Status: Approved
Branch: `test/ts04-instant-tests`

## Why

Five pages say they should navigate instantly (`export const instant = true`), but nothing checks
the most important navigation: from a calendar card to a race page the build didn't render ahead.
SV-02 changed which race pages and tabs prefetch, so a regression there would only show as a slow
click. One `@next/playwright` `instant()` test guards it, and the replay page gets the same
validation flag as its siblings.

## Scope

In:

- `export const instant = true` on the replay page, after confirming in the bundled docs what it
  does and that dev validation finds nothing blocking on it.
- `@next/playwright` 16.5.0 (same release as `next`) and `@playwright/test` 1.65.1 (same as the
  installed `playwright`) as dev dependencies.
- `playwright.config.ts` and one test in `e2e/`: a calendar card click to an unlisted race page,
  under `instant()`.
- `experimental.exposeTestingApiInProductionBuild`, behind `EXPOSE_TESTING_API=1`, in
  `next.config.ts`, so a local production build can run `instant()`.
- An `npm run test:e2e` script, and how to run it in CLAUDE.md's Checks section.

Out (not this time):

- A full set of `instant()` tests for every route.
- Running it in CI (see Decisions).
- Any change to components, `src/lib` or `src/test`.

## How it works

No visible change. `npm run test:e2e` runs Playwright against a production build served by
`next start` on port 3002 (Playwright's `webServer` starts it). The build must have been made with
`EXPOSE_TESTING_API=1`, or `instant()` can't hold back content and the test fails (it is
self-validating, below).

The test:

1. Opens `/races/2025` (a finished season; none of its races is the latest, so none was built
   ahead).
2. Under `instant()`, clicks the first race card (a real `<Link>`, as a visitor would).
3. Asserts the race page's instant UI: the hero's `h1` with the race name (the card's per-link
   prefetch renders it), and the podium skeleton (`aria-busy`) where the result will stream.
4. Asserts the classification (request-time, below `navigation()`) is not there yet.
5. After release, asserts the classification table renders.

## Motion

None.

## Data and rendering

No route changes. The replay page gains only `instant = true`, which per
`route-segment-config/instant.md` opts the segment into instant-navigation validation (dev only,
with the default `validationLevel`); it changes nothing at build or run time.

The test needs real data: the build and the race page call OpenF1.

## Stages

1. **Replay `instant` export** (server): add the export, run `npm run dev` on port 3002, open a
   replay page and a client navigation into it, and confirm the dev overlay reports no
   instant-navigation errors.
2. **Playwright rig and test** (app tooling): packages, `next.config.ts` flag, `playwright.config.ts`,
   `e2e/race-page.spec.ts`, `test:e2e` script, `e2e` in the prettier globs, CLAUDE.md Checks.
   Build with `EXPOSE_TESTING_API=1`, run the test GREEN, then prove it can fail (below).

## Acceptance criteria

- **AC1** `src/app/races/[year]/[slug]/replay/page.tsx` exports `instant = true`, and dev shows no
  instant-navigation error for the replay page (direct load and client navigation from a race page).
- **AC2** `@next/playwright` and `@playwright/test` are dev dependencies at versions published at
  least 7 days ago, matching `next` and `playwright`; the lockfile adds no other package.
- **AC3** `npm run test:e2e` passes against a local `EXPOSE_TESTING_API=1` production build.
- **AC4** The test can't pass vacuously: against a build without the testing API it fails (the
  classification is already there under the lock).
- **AC5** The test catches a blocking race page: if the hero's data were request-time (e.g. the
  hero awaited below `navigation()`), the `h1` assertion fails under the lock. Shown once locally
  with a temporary change, not committed.
- **AC6** Production builds without `EXPOSE_TESTING_API=1` don't include the testing API
  (`exposeTestingApiInProductionBuild` is false), and Vercel never sets it.
- **AC7** CI is unchanged and still green; vitest doesn't pick up the e2e file; typecheck, lint and
  format cover it.
- **AC8** CLAUDE.md's Checks section says how to build and run it.

## QA notes

- `playwright.config.ts` and `e2e/` must not be matched by vitest (`*.spec.ts`, outside `src`).
- `webServer` must reuse nothing on port 3000 (other sessions); it uses 3002.
- A build can hit OpenF1 rate limits: wait and retry.

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

- 2026-12-17: **Local only, not in CI.** The test needs a production build (`instant()` checks
  prefetched UI, which `next dev` doesn't prefetch), and the build and race page call OpenF1. A
  mocked data layer would mean changing `src/lib`/`src/test` and a fixture race set big enough to
  build every page; not worth it for one LOW item. Documented in CLAUDE.md's Checks.
- 2026-12-17: **The rig is written up in CLAUDE.md's Checks**, not a separate
  `instant-nav.rig.md`: one place for every check.
- 2026-12-17: **Replay `instant = true` is correct.** It only opts the segment into dev validation;
  the page already keeps its shell static (everything request-time is behind `<Suspense>`), like its
  five siblings.
- 2026-12-17: **Test 2025's first card.** Every 2025 race is unlisted (only the latest race is built
  ahead), and the 2025 season page is prerendered, so its cards are always there.
