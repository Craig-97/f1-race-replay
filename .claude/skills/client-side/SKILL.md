---
name: client-side
description: How to build the user-facing side of F1 Race Replay (React client components, Tailwind styling, Motion animation, replay playback UI, Vitest + Testing Library tests). Use before writing or changing components, styles or motion, in a /feature stage marked app or in a one-off fix.
---

# Client side

Next.js 16 App Router, React 19 with the React Compiler, Tailwind 4, Motion, Vitest + Testing
Library. CLAUDE.md has the rules; this is how to apply them in the UI.

## Docs and skills

- Load with the Skill tool as the work needs them: `motion` and `animate` for anything that
  moves, `animation-performance` when many elements animate or something runs every frame (the
  replay map, the timing tower), `accessibility` for new controls, `vitest` for tests,
  `vercel-react-best-practices` for render-path work.
- Read the page in `node_modules/next/dist/docs/` for every Next.js API you touch (`Link`,
  `Image`, fonts, `useRouter`, Suspense and `loading.tsx`). APIs have changed since your training
  data.
- **This repo's conventions win** when a skill disagrees: CLAUDE.md first. The React Compiler is
  on, so no `useMemo`/`useCallback` for its own sake.

## Rules

- `'use client'` only on the leaf components that need it; pages and layouts stay server
  components and pass data down as props. If the data or props aren't there yet, build the
  server side first (`server-side` skill).
- Match the code around you: one component per folder with `index.ts`, logic in custom hooks,
  relative imports inside a top-level `src` folder and `~/` between them, the same label for the
  same action everywhere. Reuse existing components and helpers (grep first) and remove anything
  you leave unused.
- Motion: transform and opacity only, `layout`/`layoutId` for reflow, springs for movement,
  `MotionConfig reducedMotion="user"` respected, and anything per-frame (the replay clock, dots on
  the map) driven by motion values or `requestAnimationFrame`, not React state on every frame.
- UX comes first: works at 375px, meaningful text wraps rather than ellipsis, every control works
  by keyboard with a visible focus ring, skeletons match the final layout.
- Write or update tests next to the code you change.
- Don't edit source files through PowerShell: `Set-Content` can garble non-ASCII text. Use
  Edit/Write.

## Done when

`npm run typecheck`, `npm run lint`, `npm run format:check` (run `npm run format` if it fails)
and `npx vitest run` pass (changed areas while you work, the full run at the end), and
`npm run build` passes.
