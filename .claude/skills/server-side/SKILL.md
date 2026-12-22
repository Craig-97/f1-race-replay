---
name: server-side
description: How to build the server side of F1 Race Replay (OpenF1 data layer, Zod validation, replay data processing, 'use cache' / cacheLife, Server Components that load data, route handlers, generateStaticParams, metadata and OG images). Use before writing or changing any of these, in a /feature stage marked server or in a one-off fix.
---

# Server side

CLAUDE.md has the rules (server and client, caching, Suspense); this covers how the server side
is built here. Where a skill's advice disagrees with CLAUDE.md, CLAUDE.md wins.

## Docs and skills

- Read the page in `node_modules/next/dist/docs/` for every Next.js API you touch (`use cache`,
  `cacheLife`, `cacheTag`, `generateStaticParams`, `route.ts`, `opengraph-image`,
  `connection`, Suspense placement).
- Load `vitest` for test work and `vercel-react-best-practices` for anything on the render path.
- Load `next-cache-components-optimizer` when a stage adds a route, moves a `<Suspense>`
  boundary, or the build's route table shows a route turned dynamic or its static shell shrank.
  It adds `@next/playwright` `instant()` tests that stay in the repo: if the repo has none yet,
  ask the user before setting them up.
- Load `next-performance` first when the user says something is slow, or you can't tell which side
  the slowness is on; it routes to `next-bundle-optimizer` or `next-cache-components-optimizer`.

## How it's built

- OpenF1's free tier allows 30 requests a minute, and a build already makes about 17. Filter with
  query parameters, batch per session, and give finished sessions a long `cacheLife`. Never pull
  a whole session's `location` or `car_data`.
- Processing (downsampling positions, building the replay timeline, normalising track
  coordinates) is pure functions under `src/lib/<area>/`, unit-tested on small fixtures in
  `src/test/fixtures/`. Trim fixtures to what the test needs; never commit a full capture.
- Test edge cases against real OpenF1 data too, not only synthetic fixtures: the real Safety Car
  wording and lap-1 starts after a red flag only showed up there.
  `src/test/fixtures/redFlagRace.json` (São Paulo 2023, through `stubRecordedRace`) is a recorded
  race. Other red-flagged races: Australia, Netherlands and Mexico 2023; Japan, Monaco and
  Brazil 2024; Belgium 2025 (pre-start).
- A build that fails on OpenF1 429s is rate limiting, not your change: wait a minute and retry.
- A change to the replay timeline's shape bumps its version, so cached replays rebuild. The
  committed ones (`src/data/races`) don't: delete them and run `npm run data:races`.
- Shape data for what the component shows, typed in one place, so the client side gets clean
  props.
- Edit source files with Edit/Write, not PowerShell: `Set-Content` can garble non-ASCII text.

## Done when

`npm run typecheck`, `npm run lint`, `npm run format:check` (run `npm run format` if it fails)
and `npx vitest run` pass, and `npm run build` passes with no route turned dynamic that the spec
says is static or ISR. Note what is cached, its `cacheLife`, and each route's rendering: the PR
body's Rendering section needs it.
