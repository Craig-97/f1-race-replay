import { DecodedLap, DecodedTimeline } from './decode';
import { CarStatus } from './tower';
import { TyreCompound } from './types';

/* Purple: the quickest shown so far by anyone; green: the driver's own quickest so far */
export type TimeMark = 'fastest' | 'personal' | null;

/* A sector or lap time that is showing: seconds (null where OpenF1 has none) and its colour */
export interface LapCell {
  time: number | null;
  mark: TimeMark;
}

/* A row of the lap table; a null cell hasn't shown yet (the live lap) */
export interface LapRow {
  lap: number;
  sectors: [LapCell | null, LapCell | null, LapCell | null];
  time: LapCell | null;
  /* The car entered the pit lane during the lap (on the live lap: it's in the lane now) */
  pitted: boolean;
  /* Qualifying: the lap out of the garage, or one race control has deleted by now */
  tag?: 'out' | 'deleted';
}

export interface DriverStint {
  compound: TyreCompound;
  firstLap: number;
  /* Null for the stint in use: its end isn't known yet */
  lastLap: number | null;
  /* Laps on the tyre when it was fitted; null if unknown */
  tyreAgeAtStart: number | null;
}

export interface DriverLaps {
  /* The lap in progress, or null (not started, finished, retired or disqualified) */
  live: LapRow | null;
  /* Completed laps, newest first */
  laps: LapRow[];
  /* Stints begun by the driver's current lap, oldest first */
  stints: DriverStint[];
}

interface Options {
  driver: number;
  /* `TowerView.sectorsShown`: how many of the timeline's sector events have happened */
  shown: number;
  /* The driver's tower status: no live lap once they're out or disqualified */
  status: CarStatus;
  /* Lights out has passed (`TowerView.clock >= 0`): lap 1 is under way */
  started: boolean;
}

const mark = (time: number | null, { best, personal }: { best: number; personal: number }) => {
  if (time === null) return null;
  if (time === best) return 'fastest';
  return time === personal ? 'personal' : null;
};

const minOf = (times: (number | null)[]) =>
  times.reduce<number>((least, time) => (time === null ? least : Math.min(least, time)), Infinity);

/*
 * One driver's laps, live lap and stints as they stand after the first `shown` sector events,
 * with nothing from later: a sector shows once the replay passes its end (or, when that can't be
 * worked out, once the lap completes), a lap once it completes. Purple and green compare only
 * what has shown, across every driver.
 */
export const driverLapsAt = (
  timeline: DecodedTimeline,
  { driver, shown, status, started }: Options
): DriverLaps => {
  const own = timeline.driverLaps[driver] ?? [];
  const happened = (event: number | null) => event !== null && event < shown;
  const firstOpen = own.findIndex(lap => !happened(lap.events[2]));
  const completedCount = firstOpen === -1 ? own.length : firstOpen;
  const completed = own.slice(0, completedCount);
  const current = own.at(completedCount);
  const underWay = current !== undefined && (completedCount > 0 || started);
  const gone = status === 'out' || status === 'dsq';
  const liveLap = underWay && !gone ? current : undefined;

  // Shown once its own end or the lap's has passed. A retired car's last sectors still count
  // towards its best, as they do towards everyone's, though its unfinished lap is gone
  const sectorShown = (lap: DecodedLap, sector: number) =>
    happened(lap.events[2]) || happened(lap.events[sector]);
  const counting = own.filter(lap => !lap.deleted);
  const bestAt = (list: number[]) => (shown > 0 ? list[shown - 1] : Infinity);
  const sectorMarks = [0, 1, 2].map(sector => ({
    best: bestAt(timeline.bestSector[sector]),
    personal: minOf(
      counting.filter(lap => sectorShown(lap, sector)).map(lap => lap.sectors[sector])
    )
  }));
  const lapMarks = {
    best: bestAt(timeline.bestLap),
    personal: minOf(completed.filter(lap => !lap.deleted).map(l => l.time))
  };

  const row = (lap: DecodedLap): LapRow => {
    const live = lap === liveLap;
    const cell = (sector: number): LapCell | null => {
      if (!sectorShown(lap, sector)) return null;
      const time = lap.sectors[sector];
      return { time, mark: lap.deleted ? null : mark(time, sectorMarks[sector]) };
    };
    return {
      lap: lap.lap,
      sectors: [cell(0), cell(1), cell(2)],
      time: live ? null : { time: lap.time, mark: lap.deleted ? null : mark(lap.time, lapMarks) },
      pitted: live ? lap.pitted && (status === 'pit' || status === 'garage') : lap.pitted
    };
  };

  // On the grid the starting tyre shows; a stint still in use has no end yet
  const lapNow = Math.max(completedCount + (underWay ? 1 : 0), 1);
  const open = !gone && current !== undefined;
  const begun = (timeline.stints[driver] ?? []).filter(stint => stint.firstLap <= lapNow);
  const stints = begun.map((stint, index): DriverStint => ({
    compound: stint.compound,
    firstLap: stint.firstLap,
    lastLap: open && index === begun.length - 1 ? null : Math.min(stint.lastLap, lapNow),
    tyreAgeAtStart: stint.tyreAgeAtStart
  }));

  return {
    live: liveLap ? row(liveLap) : null,
    laps: completed.map(row).toReversed(),
    stints
  };
};

/*
 * Laps on the tyre in use (or, once the driver stops, the last one): its age when fitted plus the
 * laps completed on it. Null when there is no stint or its age when fitted is unknown.
 */
export const currentTyreAge = ({ laps, stints }: Pick<DriverLaps, 'laps' | 'stints'>) => {
  const stint = stints.at(-1);
  if (!stint || stint.tyreAgeAtStart === null) return null;
  const lastCompleted = Math.min(laps[0]?.lap ?? 0, stint.lastLap ?? Infinity);
  return stint.tyreAgeAtStart + Math.max(lastCompleted - stint.firstLap + 1, 0);
};
