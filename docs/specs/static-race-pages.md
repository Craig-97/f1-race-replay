# Static finished race pages (audit SV-02 + SV-03)

Status: Built
Branch: `fix/static-race-pages`

## Why

Every race page, 2023's included, expires within a day (the replay page) or an hour (the results
tabs), and each refresh loads all four seasons from OpenF1 again (16-18 requests). Finished races
never change, so their pages should be stored for 30 days. Fewer refreshes leave more of OpenF1's
30-a-minute allowance for visitors opening a race nobody has opened yet.

## Scope

In:

- **SV-03**: `src/app/races/[year]/not-found.tsx` stops loading the season list. Next renders a
  segment's not-found boundary into every page below it, so its `getSeasonYears()` (4 seasons, 16
  requests, `cacheLife('days')`) ran in, and capped, every race and replay page.
- **SV-02**: the results layout's `Tabs` stops awaiting `getLatestRace()` (`cacheLife('hours')`)
  to choose which tab links prefetch. The tabs keep exactly today's prefetching and instant
  skeletons.

Out (not this time):

- `src/lib/data/*` (other open PRs own it). The new lookup lives in the layout.
- The `@next/playwright` `instant()` test the audit's TS-04 suggests: the repo has no Playwright
  test setup, and the prefetch behaviour doesn't change (it keeps its unit tests).

## How it works

**Not-found under `/races/[year]`** (unknown season or race; a URL that matches no route, such as
`/races/2025/abu-dhabi/nonsense`, gets the root not-found, as on master): same
message, same button styles, the way back is worked out from the URL alone on the client
(`SeasonBackLink`, which already reads the params there):

- Below a season (`/races/2025/not-a-race`, `/races/2025/not-a-race/replay`) with a year from
  2023 (`FIRST_SEASON`) on, written as a plain 4-digit number: **All 2025 races** →
  `/races/2025`.
- On the season page itself (`/races/2022`, `/races/abc`), or for any other year: **Go to the
  calendar** → `/`. The season page only 404s for a year we don't show, so its not-found must
  never link back to itself.
- A race URL in a year we don't show yet (`/races/2099/x`) gets "All 2099 races", which leads to
  that season's not-found and its calendar link: one extra step on a made-up URL, in exchange for
  no OpenF1 calls on any page.

**Race tabs**: unchanged on screen and in behaviour. The tab bar still knows the race the build
rendered ahead ("built race"): its tabs prefetch their own pages, and every other race's data tabs
don't prefetch, taking their route skeletons (App Shells) from the built race's tabs.

## Motion

None.

## Data and rendering

- No new OpenF1 endpoints.
- **Built race**: a `getBuiltRace()` in the results layout, `'use cache'` + `cacheLife('max')`,
  returns `getLatestRace()` as it was when the entry was filled. An explicit outer `cacheLife`
  takes precedence over the inner hourly lifetime (`cacheLife` docs, "Nested caching behavior"),
  so the pages that use it are no longer hourly. `generateStaticParams` uses the same function, so
  at build both see one value: the race the build prerenders. A long-lived server keeps that
  value (correct: that's the race whose tabs were built); a new instance refills it with the then
  latest race, the same drift today's hourly lookup already has after a new race.
- **Not-found**: static, no data. `SeasonBackLink` takes no `years` prop.
- Routes:
  - `/races/[year]/[slug]` and its two tabs: latest race prerendered, others an App Shell then
    ISR on first visit. Lifetime goes from 1 hour to 30 days for finished races (results are
    `max` once `resultMayChange` is false, DC-01).
  - `/races/[year]/[slug]/replay`: same rendering, 1 day → 30 days.
  - `/races/[year]`: still 1 day (it loads the season list itself).
- No change to metadata, OG images or route handlers.

## Stages

1. **Static not-found** (app): `not-found.tsx` renders `SeasonBackLink` with no data;
   `SeasonBackLink` decides from `useParams()` (`year`, `slug`) and `FIRST_SEASON`. Tests in
   `SeasonBackLink.test.tsx` and a new `src/app/races/[year]/not-found.test.tsx`.
2. **Long-lived built race** (server): `getBuiltRace()` in `(result)/layout.tsx`, used by
   `generateStaticParams` and `Tabs`. Tests in `result.test.tsx`. Build and compare the route
   table and `OpenF1 usage` lines with the baseline.

## Acceptance criteria

- **AC1** `src/app/races/[year]/not-found.tsx` makes no data calls (no `~/lib/data` import) and is
  a plain synchronous component.
- **AC2** Its link reads "All {year} races" → `/races/{year}` below a season whose year is a
  4-digit number ≥ 2023, and "Go to the calendar" → `/` on the season page itself or for any
  other year (`2022`, `abc`, `02025`).
- **AC3** The results layout never calls `getLatestRace()` directly outside a
  `cacheLife('max')` cache scope: `Tabs` and `generateStaticParams` both use `getBuiltRace()`.
- **AC4** The tab bar's prefetching is unchanged: the built race's tabs prefetch their pages;
  another finished race's data tabs have `prefetch={false}` and ask for the built race's
  Fastest laps and Championship shells; with no built race nothing is asked.
- **AC5** `npm run build`'s route table shows a 30-day revalidate for
  `/races/2026/abu-dhabi/replay` and `/races/2026/abu-dhabi` (and its two tabs), where it showed
  1 day and 1 hour before.
- **AC6** A hover prefetch still renders only the hero (no `getLatestRace`, no result) until the
  visitor navigates.
- **AC7** Clicking a tab of an unbuilt finished race still shows its skeleton at once (dev or
  production server).
- **AC8** typecheck, lint, format, vitest and build pass.

## QA notes

- Not-found at `/races/2025/not-a-race`, `/races/2025/not-a-race/replay`, `/races/2022`,
  `/races/abc`, `/races/2025/abu-dhabi/replay` for an unknown race; desktop and 375px; focus ring
  on the button.
- An upcoming race's page still has no tabs and its tab URLs still redirect.
- Hovering a 2024 race card, then opening it and switching tabs: skeleton at once, no 404s in the
  console.

## Screenshots

The not-found button can change label on some URLs; the race tabs look the same.

| Shot                    | Route                    | Viewport | Motion | Steps |
| ----------------------- | ------------------------ | -------- | ------ | ----- |
| not-found-race-desktop  | `/races/2025/not-a-race` | desktop  | off    | none  |
| not-found-race-mobile   | `/races/2025/not-a-race` | mobile   | off    | none  |
| not-found-season-mobile | `/races/2022`            | mobile   | off    | none  |
| race-tabs-desktop       | `/races/2024/qatar`      | desktop  | off    | none  |
| race-tabs-mobile        | `/races/2024/qatar`      | mobile   | off    | none  |

## Open questions

None left.

## Decisions

2026-12-17 (settled by the session, per the user's standing rule for audit fixes):

1. **Not-found: client rule from the URL, not a plain calendar link.** Keeps "All 2025 races" for
   a mistyped race, which is the common case, at no data cost. No upper bound on the year: the
   current year needs a clock in a client render (a Suspense boundary for one link), and a wrong
   guess only costs one extra step.
2. **Built race: a `cacheLife('max')` cache around `getLatestRace()` in the layout**, rather than
   a client lookup. It keeps today's prefetch logic and tests as they are, adds no request, and
   needs no new route handler (`src/app/api/**` belongs to other PRs).
3. **Kept in the layout file**, not `src/lib/data`, which other open PRs own; it's the same value
   the layout's `generateStaticParams` lists, so it belongs beside it.
