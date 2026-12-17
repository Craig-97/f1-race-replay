# Lighter race pages (CL-01 + CL-03)

Status: Approved
Branch: `fix/lighter-race-pages`

## Why

Race result pages and the calendar download the whole replay player's JavaScript for one link,
and every page preloads a display font file nothing on the site needs. Both slow a first visit,
most of all on a phone, without the visitor seeing anything for it.

## Scope

In:

- CL-01: `RaceHero` and `LatestRaceHero` stop importing `PrefetchReplayLink` through the
  `~/components/replay` barrel, so race pages and the calendar no longer register the tower,
  scrubber, driver panel and audio code.
- CL-03: the replay loader's title uses bold italic like every other italic display heading, and
  the root layout stops loading semi-bold italic Barlow Semi Condensed.

Out (not this time):

- CL-02 (Motion's size), CL-04 (fastest-laps HTML), and the home page's own replay preview,
  which really does show replay components.
- CLAUDE.md's barrel rule (CQ-01): the fix below needs no exception, so the rule stays as it is.

## How it works

Nothing the visitor uses changes. The "Watch replay" links on the race hero, the calendar's
latest race hero and the home page's live hero behave exactly as before (prefetch on hover,
touch or focus; `deferRoute` where it was set).

The replay loader's title ("Building the replay…" and its other states) changes from semi-bold
italic to bold italic, matching `ReplayHeader`'s title and the other italic headings.

## Motion

None.

## Data and rendering

None. No route's rendering, caching or Suspense boundaries change.

## Stages

1. **Move the replay link** (app): move `src/components/replay/PrefetchReplayLink/` (component,
   index and test) to a new group, `src/components/links/`, with its own barrel. Drop it from the
   replay barrel; `RaceHero`, `LatestRaceHero` and `LiveRaceHero` import it from
   `~/components/links`.
2. **Trim the display font** (app): `ReplayLoader`'s title becomes `font-bold`. `layout.tsx`
   loads Barlow Semi Condensed as two calls to the same family: 600 and 700 upright, and 700
   italic alone.

## Acceptance criteria

- **AC1** No file outside `src/components/replay` imports `PrefetchReplayLink` from the replay
  barrel, and the replay barrel no longer exports it.
- **AC2** In `.next/diagnostics/route-bundle-stats.json`, the three result tabs
  (`/races/[year]/[slug]`, `…/championship`, `…/fastest-laps`) load less first-load JavaScript
  than before, and no route loads more; the PR shows a before/after table in KB, raw and
  gzipped. (`LatestRaceHero` renders on the home page, which also shows `ReplayPreview` and so
  keeps the player code; the season calendar never imported the link.)
- **AC3** The race hero's and the calendar latest-race hero's "Watch replay" links still prefetch
  the timeline on hover, touch and focus (the existing `PrefetchReplayLink` tests pass from their
  new home).
- **AC4** The built CSS declares Barlow Semi Condensed faces for 600 normal, 700 normal and 700
  italic only (no 600 italic), all under one family name, and each page preloads three Barlow
  files instead of four.
- **AC5** Every display-font class combination in `src` is one of the loaded faces: no
  `font-display` text renders semi-bold italic, and nothing is left synthesised.
- **AC6** The replay loader's title renders bold italic; the landing hero, calendar, race pages
  and replay page look the same as before at 1440px and 375px.
- **AC7** typecheck, lint, format check, vitest and build pass.

## QA notes

- Italic set on a parent with `font-display` text in a child (and the reverse): check
  inheritance doesn't produce semi-bold italic anywhere (`LapCounter`'s large lap figure, tower
  positions, driver codes).
- Text with `font-display` and no weight class (the `/57` beside the large lap figure) falls back
  to 600 upright, as before.
- The replay loader's error and retry states, at 375px, with the longest title: bold is a little
  wider than semi-bold, so check it still wraps cleanly.
- Hover, touch and keyboard focus on each "Watch replay" link still prefetch once.

## Screenshots

| Shot                  | Route                              | Viewport | Motion | Steps                                   |
| --------------------- | ---------------------------------- | -------- | ------ | --------------------------------------- |
| home-desktop          | /                                  | desktop  | off    | none                                    |
| home-mobile           | /                                  | mobile   | off    | none                                    |
| calendar-desktop      | /races/2025                        | desktop  | off    | none                                    |
| calendar-mobile       | /races/2025                        | mobile   | off    | none                                    |
| race-desktop          | /races/2025/abu-dhabi              | desktop  | off    | none                                    |
| race-mobile           | /races/2025/abu-dhabi              | mobile   | off    | none                                    |
| standings-mobile      | /races/2025/abu-dhabi/championship | mobile   | off    | none                                    |
| loader-desktop        | /races/2025/abu-dhabi/replay       | desktop  | off    | capture while the timeline still loads  |
| loader-mobile         | /races/2025/abu-dhabi/replay       | mobile   | off    | capture while the timeline still loads  |
| replay-desktop        | /races/2025/abu-dhabi/replay       | desktop  | off    | after the timeline loads (tower, chips) |

## Open questions

None left: see Decisions.

## Decisions

Settled 2026-12-17 (the user's standing rule for audit fixes: settle questions here and build).

1. **Own group, not a direct import.** CLAUDE.md says to import from a group's barrel; CQ-01
   suggests an exception for importing one light component by its folder. Moving
   `PrefetchReplayLink` into its own group, `src/components/links`, gives the same bundle saving
   while keeping the rule exception-free, and fits what the link is: a shared way into a replay
   used by the calendar, race and home groups, not a part of the player. The home hero keeps
   importing `IntroLights` and `ReplayPreview` from the replay barrel, as it shows them.
2. **Three faces, not two.** The audit read upright bold as unused, but a search finds
   `font-display font-bold` without `italic` in several places (calendar card titles, podium
   names, tyre badges, car markers, stint labels, the gap chip, the lap table's badge).
   Dropping it would render them at 600, visibly lighter. Semi-bold italic is used only by the
   loader title, so that face is the one to drop: 600 normal, 700 normal and 700 italic.
3. **Two `next/font` calls for one family.** `next/font/google` loads every weight × style
   combination, so three faces need two calls: `weight: ['600', '700']` upright, and
   `weight: '700', style: 'italic'`. Both emit `@font-face` rules under the same family name,
   `Barlow Semi Condensed` (checked in the built CSS), so the browser treats them as one family
   and `--font-display` stays a single family. If a build ever hashes family names per call, AC4
   catches it.
