# Lighter Motion (CL-02)

Status: Approved
Branch: `fix/lighter-motion`

## Why

Every page except 404 loads Motion's full 59 KB (gzipped) chunk before it can hydrate, though the
calendar and the result pages only fade, lift, slide underlines and draw outlines. Loading only the
features each page uses makes the first load lighter with the same animations.

## Scope

In:

- Root `MotionProvider` adds `<LazyMotion features={domAnimation} strict>` inside the existing
  `<MotionConfig reducedMotion="user">`.
- Every `motion.*` element becomes `m.*` (from `motion/react`).
- Elements that use `layout` (timing tower rows, preview tower rows, lap table rows, standings
  rows, the segmented control pill) sit inside a `LayoutMotion` wrapper that loads `domMax`
  (layout + drag) in its own chunk after hydration, only on the pages that render them.
- ESLint rejects `motion` from `motion/react` (use `m`) and a direct `domMax` import outside the
  wrapper's features file.
- `next.config.ts`: Turbopack aliases `motion/react` to `framer-motion` (see Decisions), without
  which nothing in Motion tree-shakes.
- Tests: `@testing-library/react` resolves to `src/test/render.tsx`, whose `render` wraps every
  test in the same strict `LazyMotion`.

Out (not this time):

- Replacing Motion with CSS for card hover/focus or tab effects: gestures cost ~2 KB gzipped
  (`domMin` measured 38.9 KB vs `domAnimation` 41.3 KB in an esbuild probe), not worth the risk
  of changing how they feel.
- The imperative `animate`, `inView`, motion values and hooks: they are the ~34 KB core every
  route still needs.

## How it works

Nothing visible changes. Under the hood:

1. `src/components/providers/MotionProvider` renders
   `MotionConfig reducedMotion="user"` → `LazyMotion features={domAnimation} strict`.
   `strict` makes any leftover `motion.*` throw in development.
2. `m.div` etc. take animation, exit, variants and hover/tap/focus gestures from `domAnimation`.
3. `src/components/providers/LayoutMotion` is a client component:
   `<LazyMotion features={features} strict>`. Until `domMax` has loaded once, `features` is Motion's
   async loader (`() => import('./features')`), which `LazyMotion` calls after hydration; the `m`
   elements below it show their server HTML until it resolves, then Motion creates their visual
   elements, mounts their layout tracking on their DOM nodes and runs any entrance they skipped.
   After that, later mounts get `domMax` synchronously. The loader lives in
   `src/hooks/useLayoutFeatures`, whose `features.ts` is the only file that names `domMax`.
4. Wrapped: `SegmentedControl`, `TimingTower`, `PreviewTower`, `LapTable`, `StandingsPanel`.

## Motion

Unchanged: same elements, props, springs and tweens. Reduced motion still comes from the root
`MotionConfig reducedMotion="user"` and the components' own `useReducedMotion` checks. The only
timing difference: on a page's first load, elements under `LayoutMotion` don't animate until
`domMax` has loaded (a few ms after hydration). No layout animation runs on a first render, and
the championship autoplay waits 400 ms after the tables are seen, so in practice nothing is lost.

## Data and rendering

None: no server, cache or route changes. Client first-load JS shrinks per route (table below).

## Stages

1. **Calendar first** (app): root `LazyMotion` (not strict yet), `m` in RaceCard, TabNav,
   CircuitOutline. Build and measure `/races/[year]`.
2. **Roll out** (app): every other `motion.*` → `m.*`, `LayoutMotion` + features chunk, `strict`,
   ESLint rule, tests. Build and measure every route.

## Acceptance criteria

- **AC1** No `motion` component import remains in `src/`; ESLint fails on `import { motion }
from 'motion/react'`.
- **AC2** Root provider is `MotionConfig reducedMotion="user"` wrapping `LazyMotion` with
  `domAnimation` and `strict`.
- **AC3** `domMax` is imported only by the `LayoutMotion` features file, and only through a dynamic
  `import()`, so it is not in any route's first-load chunks.
- **AC4** First-load JS (gzipped, from `.next/diagnostics/route-bundle-stats.json`) drops on every
  route that loaded Motion; the table below records before/after.
- **AC5** Calendar cards still lift/draw on scroll and react to hover and focus; season and race
  tabs' underline still slides; race hero outline still draws.
- **AC6** Timing tower rows, preview tower rows, lap table rows and standings rows still slide to
  new places on reorder; segmented control pill still slides.
- **AC7** Replay overlays, loader, start lights, rain, weather/track chips and scrubber look and
  move as before.
- **AC8** With reduced motion, everything appears in its final state as before.
- **AC9** No console errors (including Motion's strict-mode error) on any route.

## QA notes

Page restored from Activity (back/forward) then a pill switch; fast tab switching before the
domMax chunk lands; championship switch at 375px; replay at every speed with overtakes.

## Screenshots

| Shot                | Route                          | Viewport | Motion | Steps                     |
| ------------------- | ------------------------------ | -------- | ------ | ------------------------- |
| landing             | `/`                            | desktop  | on     | wait for hero             |
| landing-mobile      | `/`                            | mobile   | on     | wait for hero             |
| calendar            | `/races/2025`                  | desktop  | on     | hover a card              |
| calendar-mobile     | `/races/2025`                  | mobile   | off    |                           |
| championship        | race championship tab          | desktop  | on     | switch drivers/teams      |
| championship-mobile | race championship tab          | mobile   | on     | switch the control        |
| replay              | `/races/2026/abu-dhabi/replay` | desktop  | on     | play, watch tower reorder |
| replay-mobile       | `/races/2026/abu-dhabi/replay` | mobile   | off    | reduced motion            |

## Bundle sizes

First-load JS from `.next/diagnostics/route-bundle-stats.json`, each chunk gzipped (level 9) and
summed. "Alias only" is master's code with just the `next.config.ts` alias, to show each part's
share.

| Route                               | Before   | Alias only | After    | Change   |
| ----------------------------------- | -------- | ---------- | -------- | -------- |
| `/`                                 | 262.0 KB | 262.1 KB   | 250.7 KB | −11.3 KB |
| `/races/[year]`                     | 220.2 KB | 220.3 KB   | 208.8 KB | −11.4 KB |
| `/races/[year]/[slug]`              | 232.1 KB | 232.2 KB   | 220.7 KB | −11.4 KB |
| `/races/[year]/[slug]/championship` | 232.1 KB | 232.2 KB   | 220.7 KB | −11.4 KB |
| `/races/[year]/[slug]/fastest-laps` | 232.1 KB | 232.2 KB   | 220.7 KB | −11.4 KB |
| `/races/[year]/[slug]/replay`       | 259.8 KB | 259.8 KB   | 248.5 KB | −11.3 KB |
| `/_not-found`                       | 157.0 KB | 157.0 KB   | 189.2 KB | +32.2 KB |

- Motion's code on a Motion route went from one 58.8 KB chunk to about 47 KB; `domMax`'s layout
  and drag code (15.9 KB) is now a separate chunk, fetched after hydration only where
  `LayoutMotion` renders (landing, championship, replay).
- The 404 page renders no Motion, so before it carried only `MotionConfig`. The root
  `LazyMotion` now gives it the `domAnimation` core (32 KB). It is the one rarely visited route,
  and the same chunk serves every other page from cache afterwards. See Decisions.
- Saving is smaller than the audit's 20-30 KB guess: `animate`, `inView` and the motion values
  the hooks use are most of Motion, and every route uses them.

## Open questions

None left.

## Decisions

- 2026-12-17: `domAnimation` at the root, `domMax` loaded lazily only under `LayoutMotion`, rather
  than `domMax` everywhere (which would save nothing: an esbuild probe gave 57.2 KB for `m` +
  `domMax` vs 57.0 KB for `motion`).
- 2026-12-17: Keep Motion for card and tab effects instead of CSS: `domMin` would save only a
  further ~2 KB and risks changing the feel.
- 2026-12-17: First built as a nested sync `LazyMotion` swapping `domAnimation` → `domMax`, to keep
  a renderer throughout. Code review found that a swap under already-mounted elements creates
  their projection nodes but never mounts them (Motion's ref callback only runs again for a new
  visual element), so their layout never animated on a page's first load (reproduced in jsdom).
  Changed to Motion's async `features` loader, which creates the visual elements after the load;
  `LayoutMotion.test.tsx` checks the projection is attached to an element that mounted before the
  chunk (it fails on the first version).
- 2026-12-17: Calendar-first trial: converting only the calendar's components saved nothing (it
  grew 3 KB). Two reasons, both fixed by the rollout: the `~/components/ui` barrel brought
  `SegmentedControl`'s `motion` onto the calendar, and `motion/react`'s entry
  (`import * as fm from 'framer-motion'; const motion = fm.motion`) stops Turbopack tree-shaking
  any of Motion. `optimizePackageImports: ['motion', 'framer-motion']` changed nothing.
- 2026-12-17: Alias `motion/react` → `framer-motion` in `turbopack.resolveAlias` rather than
  importing `framer-motion` in code: imports stay `motion/react` as CLAUDE.md asks (the ESLint ban
  on `framer-motion` stays), and `motion` pins `framer-motion` to its exact version, so the
  exports are the same. Alias alone saves nothing (table above); `m` + `LazyMotion` alone saves
  nothing either.
- 2026-12-17: Accept the 404 page's +32 KB rather than move `LazyMotion` into each route's tree:
  a route that missed it would have `m` elements that silently never animate, while the root one
  with `strict` catches every leftover `motion` element.
- 2026-12-17: Tests render inside a strict `LazyMotion` (`src/test/render.tsx`, aliased in
  `vitest.config.mts`) but not the root `MotionConfig`: test files already choose reduced motion by
  mocking `useReducedMotion`, and the system setting would override them.
