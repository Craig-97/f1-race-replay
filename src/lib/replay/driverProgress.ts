import { anchorToLaps, Outline, projectSamples, Progress, resampleProgress } from '~/lib/track';
import { Lap, LocationSample, SessionResult } from './inputs';
import { TrackStatusPeriod } from './trackStatus';
import { ReplayWindow } from './window';

// Progress smaller than this is position noise, not the car moving
const MOVING_METRES = 5;
// A new position this long after the last one, and this far away, means the data in between is
// missing or stale (OpenF1 repeating an old position); a closer one means the car was parked
const GAP_MS = 5000;
const GAP_METRES = 100;
// Location further than this from the line at a lap start disagrees with the lap timing
const TRUSTED_METRES = 250;
// About the fastest an F1 car goes (m/s, 360 km/h), plus position noise (m)
const MAX_SPEED = 100;
const NOISE_METRES = 30;
// AC16: a car should be this close to the line when its lap starts
const ON_LINE_METRES = 50;
// Pace on the first lap, before lap timing gives one
const TYPICAL_LAP_MS = 90_000;

/*
 * Splits samples into runs of usable data. Repeats of a position are kept while the car is
 * parked (grid, pit box, red flag) but dropped when the car then reappears far away.
 */
const usableRuns = (samples: LocationSample[]) => {
  const runs: LocationSample[][] = [];
  let run: LocationSample[] = [];
  let repeats: LocationSample[] = [];
  let last: LocationSample | undefined;
  for (const sample of samples) {
    if (last && sample.x === last.x && sample.y === last.y) {
      repeats.push(sample);
      continue;
    }
    const jumped =
      last !== undefined &&
      sample.time - last.time > GAP_MS &&
      Math.hypot(sample.x - last.x, sample.y - last.y) / 10 > GAP_METRES;
    if (jumped) {
      runs.push(run);
      run = [];
    } else {
      run.push(...repeats);
    }
    run.push(sample);
    repeats = [];
    last = sample;
  }
  run.push(...repeats);
  return [...runs, run].filter(r => r.length > 0);
};

/*
 * Where lap timing says the car is: (n - 1) lengths at the start of lap n (n >= 2), and n lengths
 * at the end of the last lap when it has a time
 */
const lapDistances = (laps: Lap[], length: number) => {
  const timed = laps.filter((lap): lap is Lap & { startTime: number } => lap.startTime !== null);
  const starts = timed
    .filter(lap => lap.lapNumber >= 2)
    .map(lap => ({ time: lap.startTime, distance: (lap.lapNumber - 1) * length }));
  const last = timed.toSorted((a, b) => a.lapNumber - b.lapNumber).at(-1);
  const end =
    !last || last.duration === null
      ? []
      : [{ time: last.startTime + last.duration * 1000, distance: last.lapNumber * length }];
  return [...starts, ...end].toSorted((a, b) => a.time - b.time);
};

const between = ([a, b]: [Progress, Progress], time: number) =>
  a.distance + ((time - a.time) / (b.time - a.time)) * (b.distance - a.distance);

/*
 * Distance from lap timing at `time`: 0 until lights out, linear through each timing point, and
 * after the last one at the last lap's pace but no more than half a lap on, so every position on
 * the lap after it (a lap with no end time, a car parked after retiring, the slow lap after the
 * flag) lands on that lap
 */
const expectedDistance = (
  timing: Progress[],
  { time, length }: { time: number; length: number }
) => {
  const after = timing.findIndex(point => point.time > time);
  if (after === 0) return timing[0].distance;
  if (after > 0) return between([timing[after - 1], timing[after]], time);
  const last = timing[timing.length - 1];
  const before = timing[timing.length - 2];
  const pace = before
    ? (last.distance - before.distance) / (last.time - before.time)
    : length / TYPICAL_LAP_MS;
  return last.distance + Math.min(length / 2, pace * (time - last.time));
};

/* Distance within a run at `time`, or undefined when the run doesn't cover it */
const distanceInRun = (run: Progress[], time: number) => {
  const after = run.findIndex(sample => sample.time >= time);
  if (after === -1 || run[0].time > time) return undefined;
  return after === 0 ? run[0].distance : between([run[after - 1], run[after]], time);
};

/*
 * Places each run of samples on the outline, puts each sample on the lap the lap timing says it
 * is on, then fills gaps between runs (or a car with no location data) from the lap starts alone.
 * Where the location is further than TRUSTED_METRES from the line at a lap start (stale or
 * shifted data, or a pit lane the outline doesn't follow), the laps either side of it follow
 * the lap timing instead.
 */
const placeOnTrack = ({
  outline,
  samples,
  laps,
  lightsOut
}: {
  outline: Outline;
  samples: LocationSample[];
  laps: Lap[];
  lightsOut: number;
}) => {
  const anchors = lapDistances(laps, outline.length);
  const timing = [{ time: lightsOut, distance: 0 }, ...anchors];
  const length = outline.length;
  // The lap of a position `onLap` metres round that is nearest to `distance`
  const nearest = (onLap: number, distance: number) =>
    onLap + length * Math.round((distance - onLap) / length);
  // A run starts on the lap the timing gives; after that each position goes on the lap nearest
  // the one before it. Only the position round the lap is taken from the projection, whose own
  // unwrapping can miss the line on coarse or glitchy data (whole laps lost over a race).
  // A position further ahead of the furthest one so far than a car can go is a glitch (seen in
  // pit lanes), and is dropped: kept, it would hold the car ahead until the timing caught up.
  const runs = usableRuns(samples)
    .map(run => {
      let previous: number | undefined;
      let furthest: Progress | undefined;
      return projectSamples(outline, run).flatMap(sample => {
        const onLap = ((sample.distance % length) + length) % length;
        const distance = nearest(
          onLap,
          previous ?? expectedDistance(timing, { time: sample.time, length })
        );
        const reach = furthest
          ? furthest.distance + MAX_SPEED * ((sample.time - furthest.time) / 1000) + NOISE_METRES
          : Infinity;
        if (distance > reach) return [];
        previous = distance;
        if (!furthest || distance > furthest.distance) furthest = { time: sample.time, distance };
        return [{ time: sample.time, distance }];
      });
    })
    .filter(run => run.length > 0);
  const placedAt = (time: number) =>
    runs.map(run => distanceInRun(run, time)).find(distance => distance !== undefined);

  // Indexes into `timing` (0 is lights out, which is never checked)
  const fill = new Set<number>();
  const distrusted: { from: number; to: number }[] = [];
  timing.forEach((point, index) => {
    if (index === 0) return;
    const placed = placedAt(point.time);
    if (placed === undefined) fill.add(index);
    else if (Math.abs(placed - point.distance) > TRUSTED_METRES) {
      const before = timing[index - 1];
      const to = timing[index + 1]?.time ?? point.time + (point.time - before.time);
      distrusted.push({ from: before.time, to });
      fill
        .add(index - 1)
        .add(index)
        .add(index + 1);
    }
  });
  if (runs.length === 0 && laps.length > 0) fill.add(0);

  const kept = runs
    .flat()
    .filter(sample => !distrusted.some(span => sample.time > span.from && sample.time < span.to));
  const filled = [...fill].filter(index => index < timing.length).map(index => timing[index]);
  return {
    points: [...kept, ...filled].toSorted((a, b) => a.time - b.time),
    // Lap starts where the location disagreed with the timing
    snapped: distrusted.length
  };
};

/* When the car last made real progress (epoch ms) */
const lastMovingTime = (progress: Progress[]) => {
  let reference = -Infinity;
  let time = progress[0]?.time ?? -Infinity;
  for (const sample of progress) {
    if (sample.distance >= reference + MOVING_METRES) {
      reference = sample.distance;
      time = sample.time;
    }
  }
  return time;
};

/* When the car's last timed lap ended (epoch ms), or -Infinity */
const lastLapEnd = (laps: Lap[]) =>
  Math.max(
    -Infinity,
    ...laps
      .filter(lap => lap.startTime !== null && lap.duration !== null)
      .map(lap => lap.startTime! + lap.duration! * 1000)
  );

/*
 * When the car's series ends (epoch ms): the end of the replay for cars that finished, the start
 * for cars that didn't start, and for retirements and disqualifications (a black flag mid-race,
 * or after the flag) the end of their last timed lap or their last moving sample, whichever is
 * later
 */
const seriesEnd = ({
  result,
  laps,
  progress,
  window
}: {
  result: SessionResult | undefined;
  laps: Lap[];
  progress: Progress[];
  window: ReplayWindow;
}) => {
  if (result?.dns || progress.length === 0) return window.t0 - 1;
  if (!result?.dnf && !result?.dsq) return window.end;
  return Math.min(window.end, Math.max(lastLapEnd(laps), lastMovingTime(progress)));
};

/*
 * Distinct positions per second while racing (outside red flags), from lights out to `until`.
 * OpenF1 sends ~3.7 a second; a car whose position went stale sends far fewer distinct ones.
 */
const freshPositionRate = (
  samples: LocationSample[],
  { from, until, redFlags }: { from: number; until: number; redFlags: TrackStatusPeriod[] }
) => {
  const isRacing = (time: number) =>
    time >= from && time <= until && !redFlags.some(red => time >= red.from && time < red.to);
  let distinct = 0;
  samples.forEach((sample, index) => {
    const before = samples[index - 1];
    if (isRacing(sample.time) && (!before || sample.x !== before.x || sample.y !== before.y)) {
      distinct++;
    }
  });
  const stopped = redFlags.reduce(
    (total, red) => total + Math.max(0, Math.min(red.to, until) - Math.max(red.from, from)),
    0
  );
  const seconds = (until - from - stopped) / 1000;
  return seconds > 0 ? distinct / seconds : 0;
};

/* How many of the car's lap starts (from lap 2) the series has, and how many are > 50 m off */
const lapStartsOffLine = (
  series: number[],
  { laps, length, t0 }: { laps: Lap[]; length: number; t0: number }
) => {
  let checked = 0;
  let off = 0;
  for (const lap of laps) {
    if (lap.lapNumber < 2 || lap.startTime === null) continue;
    const at = (lap.startTime - t0) / 1000;
    const low = Math.floor(at);
    if (low < 0 || low + 1 >= series.length) continue;
    const distance = series[low] + (series[low + 1] - series[low]) * (at - low);
    checked++;
    if (Math.abs(distance - (lap.lapNumber - 1) * length) > ON_LINE_METRES) off++;
  }
  return { checked, off };
};

/*
 * Step 3 for one driver: their location samples (from t0) placed on the outline, anchored to
 * their lap starts, cut where they retire and sampled once a second from t0. Gaps in the location
 * data follow the lap timing instead. Also reports how fresh the location data is, for the
 * completeness check.
 */
export const driverProgress = ({
  outline,
  samples,
  laps,
  result,
  window,
  redFlags
}: {
  outline: Outline;
  samples: LocationSample[];
  laps: Lap[];
  result: SessionResult | undefined;
  window: ReplayWindow;
  redFlags: TrackStatusPeriod[];
}) => {
  const inWindow = samples
    .filter(sample => sample.time >= window.t0 && sample.time <= window.end)
    .toSorted((a, b) => a.time - b.time);
  const placed = placeOnTrack({ outline, samples: inWindow, laps, lightsOut: window.lightsOut });
  const anchored = anchorToLaps(placed.points, { laps, length: outline.length });
  const until = seriesEnd({ result, laps, progress: anchored, window });
  const series = resampleProgress(anchored, { from: window.t0, until });
  const offLine = lapStartsOffLine(series, { laps, length: outline.length, t0: window.t0 });
  return {
    series,
    // Lap starts checked, and those the location got wrong: snapped to the timing, or still
    // more than 50 m from the line (AC16)
    lapStarts: offLine.checked,
    roughLapStarts: placed.snapped + offLine.off,
    // Measured while the car was racing: not parked in the garage after retiring
    positionRate: freshPositionRate(inWindow, {
      from: window.lightsOut,
      until: Math.min(until, lastLapEnd(laps)),
      redFlags
    })
  };
};
