# Planning a feature and writing its spec

Read this at step 1 of `/feature`. You plan the work and write the spec that you, the reviewers
and the user will all work from. No app code yet.

## Before planning

1. Re-read the user's `feedback-*` memories and any `project-*` memory that touches this area
   (the memory index is already in your context). Treat their decisions as settled; don't
   re-ask them.
2. Find the code this touches: routes in `src/app`, components in `src/components`, hooks, the
   data layer in `src/lib/openf1` and processing in `src/lib/`. Name real files and helpers to
   reuse; never plan a second way of doing something the app already does.
3. Check `docs/specs/` and git history for an earlier spec on the same area.
4. For anything that needs data, check what OpenF1 actually returns (`curl` one small, filtered
   request, e.g. `https://api.openf1.org/v1/sessions?year=2025&session_name=Race`) rather than
   guessing field names. Never pull a whole session's `location` or `car_data`: filter by driver
   and a short time window.
5. For each route, plan its rendering from the bundled docs (`node_modules/next/dist/docs/`),
   starting with `app/guides/optimizing-the-static-shell.md` (and `app/guides/prefetching.md`
   when navigation changes): what is in the static shell, what is cached (`'use cache'` + which
   `cacheLife`), what streams behind which `<Suspense>`, which params `generateStaticParams`
   lists, and what runs on the client. Mark each stage **server** or **app**, so you know which
   skill to load when you build it. Server stages come first.

## Write the spec

Copy `.claude/skills/feature/spec-template.md` to `docs/specs/<slug>.md` and fill every section.
Delete a section only if it truly does not apply, and say so in one line instead.

- Acceptance criteria are numbered (AC1, AC2...), each one observable and testable.
- Stages are small enough that each can be built, checked and committed on its own.
- Motion is described concretely: what moves, from where to where, spring or tween, and what
  happens with reduced motion.
- Screenshots only for changes that alter what's on screen. Otherwise write "None: no visible
  change". The list names route, viewport (desktop, mobile), whether motion is on, and clicks
  needed. Cover desktop and 375px mobile.

## Questions

Anything that is the user's call (copy, which page, behaviour choices, scope cuts, visual
direction) goes to the user with AskUserQuestion: standalone wording, your recommendation first,
up to 4 per call. Record each answer in the spec's Decisions section with the date. Don't ask
about things you can settle from the code or the docs, and never answer a product question on
the user's behalf.
