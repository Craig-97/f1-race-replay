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
- Tests render the root provider where they need animation.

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
   `<LazyMotion features={features} strict>` where `features` starts as `domAnimation` and swaps
   to `domMax` once `import('./features')` resolves (in an effect, so after hydration). The
   context change re-renders the `m` elements below it, which then get their projection nodes, so
   the next reorder or pill slide animates. Elements keep a renderer the whole time, so fades and
   entrances below it never wait for the chunk.
4. Wrapped: `SegmentedControl`, `TimingTower`, `PreviewTower`, `LapTable`, `StandingsPanel`.

## Motion

Unchanged: same elements, props, springs and tweens. Reduced motion still comes from the root
`MotionConfig reducedMotion="user"` and the components' own `useReducedMotion` checks. The only
timing difference: a layout animation can't run until `domMax` has loaded (a few ms after
hydration); no layout animation runs on first render anyway.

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

Filled in at the end of the build (first-load JS, gzipped).

## Open questions

None left.

## Decisions

- 2026-12-17: `domAnimation` at the root, `domMax` loaded lazily only under `LayoutMotion`, rather
  than `domMax` everywhere (which would save nothing: an esbuild probe gave 57.2 KB for `m` +
  `domMax` vs 57.0 KB for `motion`).
- 2026-12-17: Keep Motion for card and tab effects instead of CSS: `domMin` would save only a
  further ~2 KB and risks changing the feel.
- 2026-12-17: Swap features inside a nested sync `LazyMotion` rather than an async `features`
  function: an async bundle leaves the `m` elements below it without a renderer until it loads,
  which would skip their entrance animations.
