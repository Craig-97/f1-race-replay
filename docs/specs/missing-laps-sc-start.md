# Missing laps and Safety Car starts (audit DC-02, DC-03)

Status: Approved
Branch: `fix/missing-laps-sc-start`

## Why

One lap OpenF1 doesn't list hides every later lap of that driver (the lap table stops and the
tyre sticks on an old stint), and a Safety Car deployed before a wet start never shows, so the
race looks green from lights out.

## Scope

In:

- `lapStarts` keeps going past a missing lap, estimating its start from the laps either side.
- A missing lap shows blank sector and lap times.
- A Safety Car or VSC open at lights out carries into the race, starting at lights out.

Out (not this time):

- `findDataProblems` (`completeness.ts`, owned by another audit PR): a gap inside a car's laps
  stays unreported, because the replay now copes with it.
- Any UI change.

## How it works

- Lap starts: for laps 1..totalLaps up to the car's last listed lap, a start OpenF1 gives wins,
  then (as today) previous start + previous duration. A lap with no start by either route is
  spaced evenly between the nearest known starts either side. After the last known start nothing
  is invented (a retired car's laps still end there).
- A lap with no row has null sectors and no lap time; `decode` already shows these as blank.
  Exception: a finisher's missing last lap takes its time from the listed slow lap's start (both
  real line crossings), so it completes instead of staying live after the flag.
- Track status: every race-control message is read in order, so a Safety Car or VSC
  open at lights out is carried from lights out; periods that end before it are dropped. A red
  flag still open at lights out is dropped (the race can't start under one, so its end was
  missed).
- The real Safety Car start on record (2025 Belgium, session 9939) has no SafetyCar message:
  race control sends Other "RACE WILL START BEHIND THE SAFETY CAR" before the start and
  "ROLLING START" when it ends (lap 4), with "GREEN LIGHT - PIT EXIT OPEN" just before lights
  out. So that announcement opens a Safety Car, "ROLLING START" / "STANDING START" (the whole message, not an announcement) closes it,
  and a pre-start pit-exit green no longer closes a Safety Car. The chequered flag only counts once the race has started.

## Motion

None.

## Data and rendering

None: the timeline payload keeps its shape (`REPLAY_VERSION` unchanged).

## Stages

1. **Lap starts for missing laps** (server): `src/lib/replay/build.ts` (`lapStarts`, `lapTiming`).
2. **Safety Car at the start** (server): `src/lib/replay/trackStatus.ts`.
3. **Tests** (server): synthetic race with lap 4 of 6 missing; Safety Car before lights out.

## Acceptance criteria

- **AC1** With lap 4 of 6 missing, the car still has 6 lap starts, and lap 4's start is midway
  between lap 3's and lap 5's.
- **AC2** Lap 4's three sectors are null and it has no lap time; laps 5 and 6 keep theirs.
- **AC3** Two consecutive missing laps are spaced evenly.
- **AC4** Trailing missing laps (retirement) add no starts.
- **AC5** A Safety Car deployed before lights out and ended after it gives a period `sc` from
  lights out to its end; one never ended runs to the chequered flag.
- **AC6** A period that ends before lights out is dropped; a VSC open at lights out is carried;
  a red flag open at lights out is dropped; a chequered flag before lights out is ignored.
- **AC6b** 2025 Belgium's messages give a Safety Car from lights out to the rolling start.
- **AC6c** A finisher's missing last lap is kept when the slow lap after the flag is listed.
- **AC7** Existing behaviour is unchanged (tests stay green).

## QA notes

Lap 1 missing, a missing lap with a neighbour that has no start but a duration, the slow lap after
the flag, a chequered flag before lights out.

## Screenshots

None: no visible change.

## Open questions

None.

## Decisions

2026-12-17: `findDataProblems` is not changed here (another session owns `completeness.ts`);
the gap is now harmless so it needn't be reported.
2026-12-17: only a Safety Car or VSC carries over lights out, not a red flag (see How it works).
2026-12-17 (review): handle the real Safety Car start wording from 2025 Belgium; QA: a
missing last lap counts when a later lap (the slow lap after the flag) is listed.
