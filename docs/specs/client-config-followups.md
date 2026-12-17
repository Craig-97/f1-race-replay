# Client and config follow-ups (batch 5)

Status: Approved
Branch: `fix/client-config-followups`

## Why

Four small fixes from the audit and earlier PR reviews: Space should pause the replay after a
driver is clicked, the site should send a few cheap security headers, the Motion alias should
fail loudly rather than silently break animations, and the replay-barrel lint guard should have
no easy gaps.

## Scope

In:

- CL-02 follow-ups: guard the `motion/react` → `framer-motion` alias against a second copy;
  make the `useLayoutFeatures` "keeps what it gave a mount" test able to fail.
- CL-01 follow-ups: the replay-barrel lint guard catches relative and `/index` imports, and
  covers every component group and route file except the replay page and the home live hero.
- CL-05: after a pointer click on a tower row, focus leaves the row so Space plays / pauses.
- RB-07: `X-Content-Type-Options`, `Referrer-Policy` and `Content-Security-Policy:
frame-ancestors 'none'` on every response.

Out (not this time):

- A full script CSP; other controls that keep focus after a click (Space presses them again,
  which already plays / pauses or is what a button does).

## How it works

- **CL-05** (`/races/[year]/[slug]/replay`, `TowerRow`): a click with a pointer behind it
  (`event.detail > 0`) pins / unpins as today, then blurs the row. The row stays lit on the map
  while the pointer is over it. Space now reaches `useReplayShortcuts` (focus on `body`) and
  plays / pauses. Enter or Space on a focused row (detail 0) is unchanged: the row keeps focus
  and its focus ring, and opening the panel from the keyboard still moves focus into it.
- **RB-07**: `next.config.ts` `headers()` adds the three headers to `/:path*`, so `next start`
  and Vercel send them on pages, route handlers and static files (the app has no OG image routes). `vercel.json` is unchanged (Next's headers ship
  with the deployment).
- **CL-02 alias**: `next.config.ts` resolves `framer-motion/package.json` both from the project
  and from `motion`'s own folder; if they differ it throws at config load, naming the fix
  (`npm dedupe` / align versions). Today they're the same hoisted copy.
- **CL-01 lint**: `REPLAY_BARREL` becomes a `patterns` regex matching `~/components/replay`,
  `../../replay`, `../../components/replay`, each with optional `/index`. It applies to
  `src/components/**` and `src/app/**`, except `src/components/replay/**`,
  `src/components/home/LiveRaceHero/**`, the replay route and test files.

## Motion

None.

## Data and rendering

None: no data or rendering change. Every route gains three response headers.

## Stages

1. **Config and lint** (app): `next.config.ts` (headers, alias guard), `eslint.config.mjs`.
2. **Tests and tower focus** (app): `useLayoutFeatures.test.tsx`, `TowerRow.tsx` +
   `TowerRow.test.tsx`.

## Acceptance criteria

- **AC1** After a mouse click on a tower row, pressing Space toggles playback, and the panel
  opens / closes as before.
- **AC2** Enter or Space on a keyboard-focused row pins it as before; the row (or the opened
  panel) keeps focus and the focus ring stays visible.
- **AC3** A row clicked with the pointer stays highlighted on the map while the pointer is over it.
- **AC4** `curl -I` on `/`, a race page, a replay page, the replay JSON route and a font of a production build shows
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and
  `Content-Security-Policy: frame-ancestors 'none'`; fonts and pages still load with no
  console errors.
- **AC5** Config load throws a clear error when `motion` resolves a different `framer-motion`
  from the project's; it loads normally today.
- **AC6** The "keeps what it gave a mount" test fails if the hook returns the loaded features to a
  mount that first got the loader.
- **AC7** `npm run lint` flags `~/components/replay`, `~/components/replay/index`, `../../replay`
  and `../../replay/index` in a race, calendar, ui or layout component and in a `src/app/races`
  route file; it allows them in the replay page, the home live hero and the replay group.

## QA notes

Pin then unpin by mouse then Space; touch tap on mobile (detail 1); Space while the panel is open
after a mouse click; Tab after a mouse click; Escape closing the panel; reduced motion unchanged.

## Screenshots

| Shot             | Route  | Viewport | Motion | Steps                                    |
| ---------------- | ------ | -------- | ------ | ---------------------------------------- |
| row-clicked      | replay | desktop  | off    | click a tower row, press Space           |
| row-keyboard     | replay | desktop  | off    | Tab to a tower row, Enter                |
| row-clicked-mob  | replay | mobile   | off    | tap a tower row, press Space             |
| row-keyboard-mob | replay | mobile   | off    | Tab to a tower row (focus ring visible)  |

## Open questions

None left.

## Decisions

2026-12-17 (settled by the builder, per the standing rule to skip checkpoints):

1. **Blur vs ignoring Space on a mouse-focused row:** blur. `:focus-visible` starts matching on
   the first key press, so a check in the shortcut hook is unreliable.
2. **Alias:** guard instead of re-pointing. Aliasing to a path skips `framer-motion`'s `exports`
   conditions; a config-load check is cheap and fails loudly.
3. **Headers in `next.config.ts`, not `vercel.json`:** one place, and `next start` can verify it.
4. **Lint tests:** the repo has none, so the rule is checked with probe files during QA rather
   than adding an ESLint-in-Vitest harness.
5. **Guard scope:** all component groups and app routes, not just race / calendar, so a shared
   `ui` or `layout` import can't pull the player onto every page.
