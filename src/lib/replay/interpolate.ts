import { TrackShape } from '~/lib/track';

/* Index of the last value ≤ `value` in an ascending list, or -1 */
export const lastAtOrBefore = (sorted: ArrayLike<number>, value: number) => {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (sorted[middle] <= value) low = middle + 1;
    else high = middle;
  }
  return low - 1;
};

/* Index of the last item whose `time` is ≤ `time`, in a list sorted by time, or -1 */
export const lastTimedAtOrBefore = (items: readonly { time: number }[], time: number) => {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (items[middle].time <= time) low = middle + 1;
    else high = middle;
  }
  return low - 1;
};

/*
 * The curve's slope at sample `index` (Fritsch-Butland, the local form of Fritsch-Carlson): the
 * harmonic mean of the slopes either side, or 0 where they differ in sign or one is flat. With
 * those slopes a cubic between samples never overshoots them, so a car never runs backwards.
 */
const tangent = (series: Float32Array, index: number) => {
  const last = series.length - 1;
  if (index === 0) return series[1] - series[0];
  if (index === last) return series[last] - series[last - 1];
  const before = series[index] - series[index - 1];
  const after = series[index + 1] - series[index];
  if (before * after <= 0) return 0;
  return (2 * before * after) / (before + after);
};

/*
 * A car's distance (metres) at `time` (seconds from t0) from its once-a-second series, by
 * monotone cubic interpolation: speed changes smoothly between samples. Before the first sample
 * it is the first; after the last (the car retired, or the replay ended) it stays at the last.
 * `undefined` for a car with no series.
 */
export const distanceAt = (series: Float32Array, time: number) => {
  const last = series.length - 1;
  if (last < 0) return undefined;
  if (time <= 0) return series[0];
  if (time >= last) return series[last];
  const index = Math.floor(time);
  const u = time - index;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * series[index] +
    (u3 - 2 * u2 + u) * tangent(series, index) +
    (3 * u2 - 2 * u3) * series[index + 1] +
    (u3 - u2) * tangent(series, index + 1)
  );
};

/*
 * Where on the drawn outline (viewBox units) a car `distance` metres into the race sits: the
 * distance round the lap, between the two outline points either side of it. The last point is
 * less than a step before the first, so the closing segment is shorter.
 */
export const pointAt = (track: TrackShape, distance: number) => {
  const { points, step, length } = track;
  const count = points.length / 2;
  const along = ((distance % length) + length) % length;
  const index = Math.min(Math.floor(along / step), count - 1);
  const from = index * step;
  const segment = index === count - 1 ? length - from : step;
  const u = segment > 0 ? Math.min((along - from) / segment, 1) : 0;
  const next = (index + 1) % count;
  return {
    x: points[2 * index] + (points[2 * next] - points[2 * index]) * u,
    y: points[2 * index + 1] + (points[2 * next + 1] - points[2 * index + 1]) * u
  };
};
