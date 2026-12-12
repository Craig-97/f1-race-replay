---
name: client-side
description: How to build the user-facing side of F1 Race Replay (React client components, Tailwind styling, Motion animation, replay playback UI, Vitest + Testing Library tests). Use before writing or changing components, styles or motion, in a /feature stage marked app or in a one-off fix.
---

# Client side

CLAUDE.md has the rules (structure, Motion, styles, UX); this covers how the client side is
built here. Where a skill's advice disagrees with CLAUDE.md, CLAUDE.md wins.

## Docs and skills

- Read the page in `node_modules/next/dist/docs/` for every Next.js API you touch (`Link`,
  `Image`, fonts, `useRouter`, Suspense and `loading.tsx`).
- Load as the work needs them: `motion` and `animate` for anything that moves,
  `animation-performance` when many elements animate or something runs every frame (the replay
  map, the timing tower), `accessibility` for new controls, `vitest` for tests,
  `vercel-react-best-practices` for render-path work.

## How it's built

- If the data or props a component needs aren't there yet, build the server side first
  (`server-side` skill) rather than fetching from the client.
- Anything per-frame (the replay clock, dots on the map) runs on motion values or
  `requestAnimationFrame`, not React state on every frame.
- Tests sit next to the code they cover.
- Edit source files with Edit/Write, not PowerShell: `Set-Content` can garble non-ASCII text.

## Where styles live

- `src/styles/index.css` is the entry point only: `@import 'tailwindcss'` and the partials below,
  in that order. Prettier's class sorting reads it (`tailwindStylesheet`).
- `tokens.css`: the `@theme` design tokens (colours, fonts; add radii or breakpoints here).
- `base.css`: `@layer base` element defaults (page colours and grid, focus ring, reduced motion).
- `utilities.css`: shared `@utility` classes (`num`, `eyebrow`, `panel`, `page-container`,
  `focus-ring`, `focus-ring-inset`).
- `motion.css`: easing tokens, keyframes and CSS animation utilities (`entrance`, `rise-in`,
  `fade-in`: anything that plays on load, so it doesn't wait for hydration). Motion springs for
  client components live in `~/constants/motion`.

## Done when

`npm run typecheck`, `npm run lint`, `npm run format:check` (run `npm run format` if it fails)
and `npx vitest run` pass (changed areas while you work, the full run at the end), and
`npm run build` passes.
