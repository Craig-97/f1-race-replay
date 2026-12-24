import { Lap } from '~/lib/replay/inputs';
import { LapDeletion } from './deletions';

/* A driver's best lap in a part, from `time` (epoch ms) on; null when they have none again */
export interface BestTime {
  time: number;
  driver: number;
  best: number | null;
}

interface Options {
  /* Epoch ms */
  start: number;
  settled: number;
  deletions: LapDeletion[];
  /* A driver's official best in the part (ms), null for none; 0 when OpenF1 leaves it out */
  official: (driver: number) => number | null;
}

const toMs = (seconds: number) => Math.round(seconds * 1000);

/* The laps that count for a time: not one that began in the garage, whose time has the wait in it */
export const timedLaps = (laps: Lap[]) =>
  laps
    .filter(
      (lap): lap is Lap & { startTime: number; duration: number } =>
        lap.startTime !== null && lap.duration !== null && !lap.isPitOutLap
    )
    .map(lap => ({ ...lap, end: lap.startTime + lap.duration * 1000, ms: toMs(lap.duration) }));

/*
 * Every change of a driver's best time in one part, oldest first. A deleted lap counts from its
 * end until race control deletes it, not at all when that came first, and again if race control
 * gives it back. A lap quicker than the official time that nobody said was deleted never counted.
 */
export const bestTimes = (
  laps: Lap[],
  { start, settled, deletions, official }: Options
): BestTime[] => {
  const byDriver = Map.groupBy(
    timedLaps(laps).filter(({ end }) => end > start && end <= settled),
    lap => lap.driverNumber
  );
  return [...byDriver]
    .flatMap(([driver, own]) => {
      const counting = own.flatMap(lap => {
        const gone = deletions.filter(
          deletion => deletion.driver === driver && deletion.lap === lap.lapNumber
        );
        if (gone.length === 0 && lap.ms < (official(driver) ?? Infinity)) return [];
        const countsAt = (time: number) =>
          lap.end <= time &&
          !gone.some(deletion => deletion.time <= time && time < (deletion.until ?? Infinity));
        const moments = gone.flatMap(({ time, until }) => [time, until ?? time]);
        return { ms: lap.ms, countsAt, moments: [lap.end, ...moments] };
      });
      const moments = [...new Set(counting.flatMap(lap => lap.moments))]
        .filter(time => time > start && time <= settled)
        .toSorted((a, b) => a - b);
      const changes: BestTime[] = [];
      for (const time of moments) {
        const standing = counting.filter(({ countsAt }) => countsAt(time));
        const best = standing.length > 0 ? Math.min(...standing.map(({ ms }) => ms)) : null;
        if (best !== (changes.at(-1)?.best ?? null)) changes.push({ time, driver, best });
      }
      return changes;
    })
    .toSorted((a, b) => a.time - b.time);
};
