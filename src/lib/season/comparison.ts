import { ChartDomain } from '~/lib/charts';
import { DriverLapHistory } from './types';

/*
 * How far ahead of the second driver the first is at the end of each lap, in seconds (negative
 * when behind); null once either has stopped. Laps down count in full, as time on the road.
 */
export const gapByLap = (
  [first, second]: [DriverLapHistory, DriverLapHistory],
  totalLaps: number
) =>
  Array.from({ length: totalLaps }, (_, index) => {
    const [a, b] = [first.ends[index], second.ends[index]];
    return a === undefined || b === undefined ? null : (b - a) / 1000;
  });

/* A driver's lap times in seconds, one per lap of the race */
export const lapTimes = ({ times }: DriverLapHistory, totalLaps: number) =>
  Array.from({ length: totalLaps }, (_, index) => {
    const time = times[index] ?? null;
    return time === null ? null : time / 1000;
  });

// Laps this much slower than the typical one (pit stops, a Safety Car) run off the top
const SLOW = 1.07;

/* A range that shows the racing laps apart, whatever the slowest ones took */
export const paceDomain = (times: (number | null)[]): ChartDomain => {
  const sorted = times.filter(time => time !== null).toSorted((a, b) => a - b);
  if (sorted.length === 0) return { min: 0, max: 1 };
  const typical = sorted[Math.floor(sorted.length / 2)];
  const [min, max] = [sorted[0], Math.min(sorted.at(-1)!, typical * SLOW)];
  const room = Math.max((max - min) * 0.08, 0.1);
  return { min: min - room, max: max + room };
};

/* A range round a gap that always has level (0) in it */
export const gapDomain = (gaps: (number | null)[]): ChartDomain => {
  const known = gaps.filter(gap => gap !== null);
  const [min, max] = [Math.min(0, ...known), Math.max(0, ...known)];
  const room = Math.max((max - min) * 0.08, 0.5);
  return { min: min - room, max: max + room };
};
