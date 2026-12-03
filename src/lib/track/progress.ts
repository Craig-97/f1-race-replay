import { Progress } from './types';

/* Linear interpolation of `values` at `x` over increasing `xs`, held flat beyond either end */
const interpolate = (xs: number[], { values, x }: { values: number[]; x: number }) => {
  if (x <= xs[0]) return values[0];
  if (x >= xs[xs.length - 1]) return values[values.length - 1];
  let low = 0;
  let high = xs.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (xs[middle] <= x) low = middle;
    else high = middle;
  }
  const t = (x - xs[low]) / (xs[high] - xs[low]);
  return values[low] + t * (values[high] - values[low]);
};

/*
 * Pins the series to the timing data: when lap n (n ≥ 2) starts, the car has covered exactly
 * (n − 1) track lengths. The correction at each lap start is spread linearly to the next, and
 * held before the first and after the last.
 */
export const anchorToLaps = (
  progress: Progress[],
  { laps, length }: { laps: { lapNumber: number; startTime: number | null }[]; length: number }
): Progress[] => {
  if (progress.length === 0) return progress;
  const times = progress.map(sample => sample.time);
  const distances = progress.map(sample => sample.distance);
  const anchors = laps
    .filter(
      (lap): lap is { lapNumber: number; startTime: number } =>
        lap.lapNumber >= 2 &&
        lap.startTime !== null &&
        lap.startTime >= times[0] &&
        lap.startTime <= times[times.length - 1]
    )
    .toSorted((a, b) => a.startTime - b.startTime);
  if (anchors.length === 0) return progress;

  const anchorTimes = anchors.map(lap => lap.startTime);
  const corrections = anchors.map(
    lap =>
      (lap.lapNumber - 1) * length - interpolate(times, { values: distances, x: lap.startTime })
  );
  return progress.map(sample => ({
    time: sample.time,
    distance: sample.distance + interpolate(anchorTimes, { values: corrections, x: sample.time })
  }));
};

// Samples within this many ms either side are averaged: about 5 samples at OpenF1's 3.7 Hz.
// By time, not by count, so sparse points (gaps filled from lap timing) aren't averaged together
const SMOOTHING_MS = 600;

/*
 * Distance once a second from `from` to `until` (epoch ms): never decreasing, smoothed over
 * ±0.6 s, then linearly interpolated. Index i is the distance at `from + i` seconds.
 */
export const resampleProgress = (
  progress: Progress[],
  { from, until }: { from: number; until: number }
) => {
  if (progress.length === 0 || until < from) return [];
  const times = progress.map(sample => sample.time);
  let highest = -Infinity;
  const monotone = progress.map(sample => (highest = Math.max(highest, sample.distance)));
  let first = 0;
  let last = 0;
  const smoothed = monotone.map((_, index) => {
    while (times[first] < times[index] - SMOOTHING_MS) first++;
    while (last + 1 < times.length && times[last + 1] <= times[index] + SMOOTHING_MS) last++;
    let sum = 0;
    for (let at = first; at <= last; at++) sum += monotone[at];
    return sum / (last - first + 1);
  });
  return Array.from({ length: Math.floor((until - from) / 1000) + 1 }, (_, second) =>
    interpolate(times, { values: smoothed, x: from + second * 1000 })
  );
};
