# Review follow-ups: Safety Car into a standing start, and behaviour tests

Status: Approved
Branch: `fix/review-followups`

## Why

Two nits from the reviews of PR #19 (DC-03) and PR #22 (SV-02/SV-03). A wet race that forms up
behind the Safety Car but then takes a standing start could show the Safety Car for the whole
replay. And two tests read source files as text, so a harmless refactor breaks them.

## Scope

In:

- `src/lib/replay/trackStatus.ts`: a Safety Car carried over lights out ends at the start when
  race control called "SAFETY CAR IN THIS LAP" before lights out.
- Synthetic race-control tests for that edge case in `trackStatus.test.ts`.
- `src/app/races/[year]/[slug]/(result)/result.test.tsx` ("reads the latest race only through
  the built race") and `src/app/races/[year]/not-found.test.tsx` ("loads no data"): behaviour
  tests in place of source-text matches.

Out (not this time):

- Moving `getBuiltRace` into `src/lib/data` (the SV-04 session owns the layout and data layer).
- App source under `src/app/races/**`: no seam is needed.
- The `existsSync` check in `result.test.tsx` ("keeps the replay outside the tabs' layout"): it
  checks the route tree, which is file layout by definition, and wasn't flagged.

## How it works

No visible change on the page, except a wet standing start no longer shows a Safety Car banner and
track colour for the whole race.

Track status, before lights out:

- "SAFETY CAR DEPLOYED" or "RACE WILL START BEHIND THE SAFETY CAR" opens a Safety Car, as today.
- "SAFETY CAR IN THIS LAP" (category `SafetyCar`) while that Safety Car is open and before lights
  out marks it as coming in. The cars then line up on the grid for a standing start, so the
  Safety Car ends at lights out: no Safety Car period in the race.
- Anything that opens a new period afterwards (a second "SAFETY CAR DEPLOYED", a red flag, "RACE
  WILL START BEHIND THE SAFETY CAR") clears the mark, so it applies only to the period it was sent
  in.
- After lights out, "SAFETY CAR IN THIS LAP" still neither starts nor ends a period (a race Safety
  Car ends on the green or clear flag; 2025 Belgium's rolling start ends on "ROLLING START").

## Motion

None.

## Data and rendering

OpenF1 `race_control` (already used). Checked on 2026-12-17:

- 2025 Belgium (session 9939): "RACE WILL START BEHIND THE SAFETY CAR" at 14:15:01, "SESSION
  STARTED" at 14:20:00, "ROLLING START" on lap 4. No "SAFETY CAR IN THIS LAP" before lights out,
  so it is unchanged.
- 2025 Britain (9947): "FORMATION LAP WILL BE STARTED BEHIND THE SAFETY CAR", "STANDING START",
  then lights out. No Safety Car deployed, so no period (unchanged).

No route or cache changes. The cached timelines are rebuilt on deploy, so no `REPLAY_VERSION` bump
is needed (the payload shape is unchanged).

## Stages

1. **Safety Car into a standing start** (server): `trackStatus.ts` and its tests.
2. **Behaviour tests for the race pages** (app, tests only): `result.test.tsx`, `not-found.test.tsx`.

## Acceptance criteria

- **AC1** A Safety Car deployed before lights out, then "SAFETY CAR IN THIS LAP" before lights
  out, then a standing start gives no Safety Car period, even with no further Safety Car messages
  until the chequered flag.
- **AC2** The same with "RACE WILL START BEHIND THE SAFETY CAR" in place of "SAFETY CAR DEPLOYED".
- **AC3** A Safety Car deployed again after that "IN THIS LAP" (an aborted standing start) is
  carried into the race as before, from lights out to its green flag.
- **AC4** "SAFETY CAR IN THIS LAP" after lights out still neither starts nor ends a period, and a
  red flag or VSC open at lights out is unaffected.
- **AC5** Every existing `trackStatus` test passes unchanged, 2025 Belgium included.
- **AC6** `result.test.tsx` checks, by rendering the race page and calling `generateStaticParams`,
  that every `getLatestRace` call runs straight after `cacheLife('max')`. A direct call (without
  the long-lived cache) fails it. No test in `src/app/races/**` reads a source file as text.
- **AC7** `not-found.test.tsx` checks, by rendering, that the season not-found page is not async,
  calls no `fetch` and sets no cache lifetime or tag.
- **AC8** typecheck, lint, format and the full Vitest suite pass, and the production build passes.

## QA notes

- "IN THIS LAP" exactly at lights out (`time === lightsOut`): treat as after lights out.
- "IN THIS LAP" with no Safety Car open, or with a VSC open.
- Messages out of order in the input (they're sorted).
- Mutation check for AC6: replace the built race read with a direct `getLatestRace()` in a scratch
  copy and confirm the test fails (don't commit it).

## Screenshots

None: no visible change.

## Open questions

None left.

## Decisions

- 2026-12-17: Settled here under the user's standing rule to skip the spec checkpoint.
  - A carried Safety Car with "IN THIS LAP" before lights out ends at lights out (no period),
    rather than at the "IN THIS LAP" message: periods never start before lights out anyway.
  - The rule is keyed on "SAFETY CAR IN THIS LAP" before lights out, not on a "STANDING START"
    message: 2025 Britain shows "STANDING START" can come with no Safety Car at all, and it
    can't be relied on to follow a Safety Car.
  - The built race test records the lifetime set by the latest `cacheLife` call when
    `getLatestRace` runs, and clears it after each read. That keeps the guarantee (the hourly
    latest race is only read inside a `max` cache) without tying it to where `getBuiltRace`
    lives or how it's written.
