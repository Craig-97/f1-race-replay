---
name: server-side
description: How to build the server side of F1 Race Replay (OpenF1 data layer, Zod validation, replay data processing, 'use cache' / cacheLife, Server Components that load data, route handlers, generateStaticParams, metadata and OG images). Use before writing or changing any of these, in a /feature stage marked server or in a one-off fix.
---

# Server side

Next.js 16 App Router with Cache Components and Partial Prefetching, React 19, Zod, Vitest.
CLAUDE.md has the rules; this is how to apply them on the server.

## Docs and skills

- Next.js knowledge comes from the docs bundled with the installed version, not memory: read the
  page in `node_modules/next/dist/docs/` for every Next.js API you touch (`use cache`,
  `cacheLife`, `cacheTag`, `generateStaticParams`, `route.ts`, `opengraph-image`,
  `connection`, Suspense placement). APIs have changed since your training data.
- Load `vitest` with the Skill tool for test work, `vercel-react-best-practices` for anything
  render-path, and `next-performance` or `next-cache-components-optimizer` when the work is
  about speed or the static shell.
- **This repo's conventions win** when a skill disagrees: CLAUDE.md first. The React Compiler is
  on, so no `useMemo`/`useCallback` for its own sake.

## Rules

- OpenF1 (`https://api.openf1.org/v1`) is called only from `src/lib/openf1`, which imports
  `server-only`. Parse every response with Zod there and return our own types. Keep requests
  few (the free tier allows 30 a minute): filter with query parameters, batch per session, and
  cache finished sessions for a long `cacheLife`. Never send raw OpenF1 data to the browser;
  downsample and shape it on the server.
- Processing (downsampling positions, building the replay timeline, normalising track
  coordinates) lives in pure functions under `src/lib/<area>/` with unit tests on small fixtures
  in `src/test/fixtures/`. Never commit large captures: trim fixtures to what the test needs.
- A change to the replay timeline's shape bumps its version, so cached replays rebuild.
- Await params and uncached data inside `<Suspense>` as low as possible; every `'use cache'` gets
  a `cacheLife`. Check `npm run build`'s route table for routes that lost their static shell.
- Leave the client side clean props: data shaped for what the component shows, typed in one
  place.
- Match the layout and naming around you, reuse helpers (grep first), remove anything you leave
  unused.
- Don't edit source files through PowerShell: `Set-Content` can garble non-ASCII text. Use
  Edit/Write.

## Done when

`npm run typecheck`, `npm run lint`, `npm run format:check` (run `npm run format` if it fails)
and `npx vitest run` pass, and `npm run build` passes with no route turned dynamic that the spec
says is static or ISR. Note what is cached, its `cacheLife`, and each route's rendering: the PR
body's Rendering section needs it.
