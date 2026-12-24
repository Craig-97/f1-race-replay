@AGENTS.md

# F1 Race Replay

Rewatch Formula 1 races as live telemetry. Next.js 16 (App Router, Cache Components, React
Compiler), Tailwind 4, Motion, Vitest. Data comes from the free OpenF1 API, deployed on Vercel.

Conventions match Money Manager (`../Money-Manager-App/Money-Manager`) wherever Next.js allows.

## Function and hook arguments

- Up to two required arguments can be positional: `formatGap(ms, unit)`.
- Anything more goes in one options object, and so does any argument that is optional, a boolean
  flag, or easy to swap with its neighbour (two timestamps, two lap numbers):
  `getLapTimes(sessionKey, { driver, fromLap })`, `useReplayClock(timeline, { speed, paused })`.
- A subject plus its options counts as two: `positionAt(timeline, { time })`.
- Hooks and components with more than one input take a single object.
- Name the options type (`interface Options`) when it has more than a few fields or is shared.
- ESLint enforces the count with `@typescript-eslint/max-params` (max 2). Flags and optional
  arguments aren't linted, so keep them in the object by hand.

## Ternaries

- One ternary may sit inside another; a third level may not.
- Use a lookup object (`COMPOUND_COLOURS[stint.compound]`), a `switch`, a helper with early
  returns, or pull the inner choice into its own variable first.
- ESLint enforces it with a `no-restricted-syntax` selector in `eslint.config.mjs`.

## Structure

- `src/app` is the Next.js router: route files only (`page`, `layout`, `loading`, `error`,
  `route`, `opengraph-image`). Anything reusable moves out to `src/components`.
- One component per folder: `Name/Name.tsx` + `Name/index.ts` (`export * from './Name'`), grouped
  by feature (`components/replay`, `components/calendar`, `components/ui`), each group with a
  barrel. Constants and class strings go in their own `.ts` file beside the component.
- Logic lives in custom hooks (`src/hooks/useName/`) and pure helpers (`src/lib/<area>/`), not in
  component bodies. Only `export` what another file uses.
- Shared constants live in `src/constants`, zustand stores in `src/state/<area>/`. An app-wide
  store is `create` with a `useXStore` hook and its actions inside the state (as Money Manager
  does); vanilla `createStore` + a context provider only where each instance needs its own store
  (the replay store).
- The React Compiler is on: no `useMemo`, `useCallback` or `memo` for their own sake.
- Imports are relative inside a top-level `src` folder and use `~/` between them. Outside a
  component group, import from its barrel in one line; inside it, import siblings directly.
- The exception is `components/replay`: its barrel registers the whole player (~100 KB), so only
  the replay group and the replay pages import it (ESLint rejects it in other components and
  routes; tests may). The home live hero imports its two pieces from their own folders. A light
  piece another page needs gets its own group, like the replay link in `components/links`.
- A barrel a page imports loads every client component in it. Client code only one route needs
  gets its own group (`components/compare`, `components/lapChart`), so other pages don't load it.
- TanStack Query isn't in the root layout: `QueryProvider` (`components/query`) wraps only the
  pages that fetch, and a replay link imports the query code on intent. Replay parts that start
  empty or closed load after the player, through `ReplayExtras`. Never keep a failed `import()`: a
  panel says so and asks again (`useLatePart`).
- Same feature, same name: one label for one action everywhere it appears.

## Server and client

- Components are Server Components by default. `'use client'` goes on the smallest leaf that needs
  state, effects, browser APIs or Motion (ESLint rejects it in a page or layout).
- OpenF1 is only ever called on the server, through `src/lib/openf1`, which imports
  `server-only` (ESLint rejects its URL anywhere else). The browser gets our processed data, never
  raw OpenF1 responses: it's a free community API and a race's raw position data is ~80 MB.
- Every `'use cache'` gets a `cacheLife` (and a `cacheTag` when something may need to invalidate
  it). Finished races don't change: cache them for long. The current season changes weekly.
- Await `params`, `searchParams` and uncached data inside a `<Suspense>` boundary, as low in the
  tree as it can go, so the static shell stays as big as possible. Give each boundary a skeleton
  that matches the final layout (no layout shift).
- No `Date.now()`, `Math.random()` or `new Date()` during render without `connection()` or
  `'use cache'`; the dev overlay flags it.
- Data the page needs is loaded in Server Components. The browser only fetches our own route
  handlers (the replay timeline), through TanStack Query (`useQuery` with shared query options);
  never `useEffect` + `fetch`, and never TanStack Query for data a Server Component can load.
- Validate everything from OpenF1 with Zod at the edge of `src/lib/openf1`; the rest of the app
  uses our own types.
- The last three finished seasons' races, sprints and qualifying sessions are committed in
  `src/data/races` and read before OpenF1 (`src/lib/data/committedRaces.ts`): replays as `.br`
  (qualifying and sprint qualifying too), results as `.json`, practice and sprint qualifying
  results as `.weekend.json`. Every finished season's standings are in `src/data/standings`.
  `npm run data:races` adds the missing ones and drops the rest. Run it in the same PR as a
  `REPLAY_VERSION` bump (about two hours for every session), or each replay is a slow first build
  again; after a change to how timelines or results are built with no bump, delete the files
  first. Tests see no committed race unless they `vi.unmock('~/lib/data/committedRaces')`.
- Never read `process.env` in code a `'use cache'` function reaches: Next hashes the values into
  the cache key, so entries filled at build time miss at runtime.
- `cacheLife('max')` only for data that is final and complete. A partial, empty or still-settling
  answer gets a short lifetime, or `max` keeps the bad answer for good.
- A cached function that reads another cached function wraps that read in `rethrowFresh`
  (`src/lib/data`), so an error during the build isn't stored in the outer entry.
- Shared OpenF1 getters use `'use cache: remote'`. Their entries survive deploys only because
  `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` is set in Vercel: don't remove or rotate it without reason.

## Motion

- Import from `motion/react` in client components (`import * as m from 'motion/react-m'` for
  elements in a server component). ESLint rejects `framer-motion`, `motion/react-client` and bare
  `motion` imports.
- Elements are `m.*`, never `motion.*`: the root `MotionProvider` is a strict `LazyMotion` with
  `domAnimation` (ESLint rejects `motion`). Anything animating `layout` sits inside
  `<LayoutMotion>`, which loads `domMax` after hydration; ESLint rejects `domMax` elsewhere.
- Animate `transform` and `opacity` only; layout changes go through `layout` / `layoutId`.
- Exception: Motion's `pathLength` may draw small SVG outlines (cards, race hero, loader); nothing
  else animates stroke or layout properties.
- The root wraps the app in `<MotionConfig reducedMotion="user">`; anything Motion doesn't
  cover (CSS keyframes, motion values the replay drives by hand) checks `useReducedMotion`
  itself.
- Springs for things that move (`type: 'spring'`, set `bounce` and `visualDuration`), short
  ease-out tweens for fades. Entrances never use `ease-in`.

## Styles

- One-off styling stays as Tailwind classes in the component. Variants shared between components
  are typed helpers beside them (`buttonVariants`), not new global CSS.
- Global CSS lives in the `src/styles` partials; the `client-side` skill says which holds what.

## UX

- UX comes first; effort and code simplicity come second.
- It must work at 375px (iPhone SE). Meaningful text wraps rather than ellipsis.
- Every interactive control is reachable and usable by keyboard with a visible focus ring.

## Checks

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npx vitest run`, and
  `npm run build` before a PR (it validates Cache Components and prerendering). CI
  (`.github/workflows/checks.yml`) runs the first four on every PR and push to master; Vercel
  runs the build.
- `npm run build` runs `postbuild`, which checks every route's cache lifetime
  (`scripts/checks/lifetimes.mts`) and fails the deploy on a wrong one. Set
  `SKIP_LIFETIME_CHECK=1` only for a known false alarm.
- Format with `npm run format`, never `prettier --write` on a folder: it rewrites the JSON
  fixtures.
- On Windows, stop a `next start` or `next dev` you started by its process ID. Stopping the task
  leaves node holding files in `node_modules` open, and `npm ci` then breaks it.
- `npm run test:coverage` prints a coverage summary (full report in `coverage/`).
- `package.json`'s `overrides` holds `@vitest/coverage-v8`'s dependencies back for the 7-day
  rule. It's temporary: delete it at the next vitest / coverage-v8 bump (bump the two together,
  both pinned exactly).
- Vitest runs `.test.ts` files in Node and `.test.tsx` in jsdom. A `.test.ts` that needs a DOM
  goes in `src/hooks` or gets added to `DOM_TESTS` in `vitest.config.mts`. Only those names run
  (`src/**/*.test.{ts,tsx}`, `scripts/**/*.test.{ts,mts}`): any other test file is skipped.
  Tests must not reach the network: the shared setup rejects any `fetch` a test doesn't stub
  (it doesn't cover `http` / `https` requests, which nothing uses).
- `npm run test:e2e` runs the `@next/playwright` `instant()` tests in `e2e/` (`*.spec.ts`)
  against `next start` on port 3002, which Playwright starts. Build first with the testing API:
  `EXPOSE_TESTING_API=1 npm run build`, or in PowerShell
  `$env:EXPOSE_TESTING_API = '1'; npm run build; Remove-Item Env:EXPOSE_TESTING_API`. Against
  any other build the run stops, since `instant()` can't hold content back reliably there. Local
  only: the build and pages call OpenF1, so CI doesn't run it. Run it when a change touches
  prefetching, `Suspense` boundaries or the race pages' layouts. Rebuild without the variable
  afterwards if you'll use that build for anything else.
- `@playwright/test` requires the exact `playwright` version (`shots` uses `playwright`), and
  `@next/playwright` matches `next`: bump each pair together.
- `npm run dev` serves on port 3000. `npm run shots -- <shots.json>` takes screenshots of it (see
  `scripts/qa/shots.mts`).

## Feature workflow

`/feature <what to build>` runs plan/spec → build → QA, visual QA and code review → fixes →
screenshots → PR, stopping for the user's OK after the spec and before the PR. The main session
plans, builds and fixes, loading the `server-side` and `client-side` skills for each stage; only
the independent checks run as agents (`.claude/agents/`: code-reviewer, qa-tester, visual-qa). Specs
live in `docs/specs/<slug>.md`, and their screenshots in `docs/specs/<slug>/screenshots/`. At the
PR step the user is asked whether to keep the spec; the usual answer is delete, so specs don't
reach master.
