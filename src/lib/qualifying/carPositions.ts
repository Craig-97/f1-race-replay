import { LocationSample } from '~/lib/replay/inputs';
import { CarPositionStats } from '~/lib/replay/quality';
import { Outline, Progress, projectSamples, resampleProgress } from '~/lib/track';
import { timedLaps } from './bestTimes';

// A new position this long after the last, and this far away, means the ones between are missing
const GAP_MS = 5000;
const GAP_METRES = 100;
// How fast a car is taken to have driven across a gap (m/s)
const GAP_SPEED = 50;
// Between two positions, a car that moved less than this (metres) stood still
const PARKED_METRES = 1;
// About the fastest an F1 car goes (m/s), plus position noise (m)
const MAX_SPEED = 100;
const NOISE_METRES = 30;
// A timed lap's start should be this close to the line
const ON_LINE_METRES = 50;

/* OpenF1 sends 0, 0 for a car it hasn't had a position for yet */
const hasPosition = ({ x, y }: LocationSample) => x !== 0 || y !== 0;

const distinctSamples = (samples: LocationSample[]) =>
  samples.filter(({ x, y }, index) => {
    const before = samples[index - 1];
    return !before || x !== before.x || y !== before.y;
  });

/* The car's positions, in runs without a gap: a car parked in one place isn't a gap */
const runsOf = (samples: LocationSample[]) => {
  const runs: LocationSample[][] = [];
  let moved: LocationSample | undefined;
  for (const sample of samples) {
    const metres = moved ? Math.hypot(sample.x - moved.x, sample.y - moved.y) / 10 : 0;
    if (!moved || (sample.time - moved.time > GAP_MS && metres > GAP_METRES)) runs.push([sample]);
    else runs.at(-1)!.push(sample);
    if (!moved || metres > 0) moved = sample;
  }
  return runs;
};

const metresOffLine = (distance: number, length: number) =>
  Math.abs(distance - Math.round(distance / length) * length);

/*
 * Where a car was, as metres driven once a second from `t0`. A race's cars are held to their lap
 * timing (`driverProgress`); here a lap from the garage has the wait in it, so the positions alone
 * decide. A car waits where it was parked until it must leave to be seen at its next position.
 */
export const carPositions = (
  samples: LocationSample[],
  { outline, t0, end }: { outline: Outline; t0: number; end: number }
) => {
  const { length } = outline;
  const placed: Progress[] = [];
  const seen = samples.filter(hasPosition).toSorted((a, b) => a.time - b.time);
  for (const run of runsOf(seen)) {
    projectSamples(outline, run).forEach(({ time, distance }, index) => {
      const last = placed.at(-1);
      if (!last) {
        placed.push({ time, distance });
        return;
      }
      const ahead = (((distance - last.distance) % length) + length) % length;
      const afterGap = index === 0;
      // Rolling back, or noise: it stays where it was
      const metres = !afterGap && ahead > length / 2 ? 0 : ahead;
      if (afterGap) {
        const left = time - (metres / GAP_SPEED) * 1000;
        const isParked = () =>
          placed.length < 2 || last.distance - placed.at(-2)!.distance <= PARKED_METRES;
        while (placed.length > 1 && placed.at(-1)!.time > left && isParked()) placed.pop();
        if (placed.at(-1)!.time < left && isParked()) {
          placed.push({ time: left, distance: last.distance });
        }
      } else if (metres > (MAX_SPEED * (time - last.time)) / 1000 + NOISE_METRES) return;
      placed.push({ time, distance: last.distance + metres });
    });
  }
  return resampleProgress(placed, { from: t0, until: placed.length > 0 ? end : t0 - 1 });
};

/* How good a car's positions are, over its timed laps: it is parked for most of the session */
export const carPositionStats = (
  series: number[],
  options: {
    samples: LocationSample[];
    laps: Parameters<typeof timedLaps>[0];
    length: number;
    t0: number;
  }
): CarPositionStats => {
  const { samples, length, t0 } = options;
  const laps = timedLaps(options.laps);
  const starts = laps.flatMap(({ startTime }) => {
    const second = (startTime - t0) / 1000;
    const before = Math.floor(second);
    if (before < 0 || before + 1 >= series.length) return [];
    const moved = series[before + 1] - series[before];
    return metresOffLine(series[before] + moved * (second - before), length);
  });
  const quickest = laps.toSorted((a, b) => a.ms - b.ms)[0];
  const onLap = quickest
    ? distinctSamples(
        samples.filter(({ time }) => time >= quickest.startTime && time < quickest.end)
      )
    : [];
  return {
    positionRate: quickest ? onLap.length / (quickest.ms / 1000) : 0,
    lapStarts: starts.length,
    roughLapStarts: starts.filter(metres => metres > ON_LINE_METRES).length
  };
};
