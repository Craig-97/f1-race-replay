import { Point } from './geometry';
import { toView } from './outline';
import { LocationPoint, Outline, Progress } from './types';

// Only search this far ahead of the last projection (and a little behind it, for a car rolling
// back), so a car never jumps to a nearby part of the track: the other side of a hairpin, or
// Suzuka's crossover. Widened ahead when samples are far apart in time.
const MIN_AHEAD_METRES = 300;
const BEHIND_METRES = 50;
const MAX_SPEED_METRES_PER_SECOND = 100;

/*
 * Nearest outline position (metres from the line) to `target`, searching `total` segments from
 * `first` on (wrapping, so it may be negative). Runs for ~30 segments of each of a race's
 * ~400,000 samples, most of a timeline build's own time: plain numbers here, no arrays or
 * iterators per segment.
 */
const nearestPosition = (
  { points, length, step }: Outline,
  { target: [x, y], first, total }: { target: Point; first: number; total: number }
) => {
  const count = points.length / 2;
  let segment = 0;
  let position = 0;
  let nearest = Infinity;
  let index = ((first % count) + count) % count;
  for (let searched = 0; searched < total; searched++) {
    const next = index + 1 === count ? 0 : index + 1;
    const ax = points[index * 2];
    const ay = points[index * 2 + 1];
    const dx = points[next * 2] - ax;
    const dy = points[next * 2 + 1] - ay;
    const lengthSquared = dx * dx + dy * dy;
    const along = lengthSquared === 0 ? 0 : ((x - ax) * dx + (y - ay) * dy) / lengthSquared;
    const t = Math.min(1, Math.max(0, along));
    const ex = ax + t * dx - x;
    const ey = ay + t * dy - y;
    const distanceSquared = ex * ex + ey * ey;
    if (distanceSquared < nearest) {
      nearest = distanceSquared;
      segment = index;
      position = index * step + t * (index === count - 1 ? length - index * step : step);
    }
    index = next;
  }
  return { segment, position };
};

/*
 * Places each location sample on the outline and unwraps it to cumulative distance: one track
 * length is added each time the car crosses the timing line. A first sample in the second half
 * of the lap counts as behind the line (a grid slot), so it starts negative.
 */
export const projectSamples = (outline: Outline, samples: LocationPoint[]): Progress[] => {
  const { length, step, frame } = outline;
  const count = outline.points.length / 2;
  const result: Progress[] = [];
  let previous: { time: number; segment: number; position: number } | undefined;
  let distance = 0;

  for (const sample of samples) {
    const target = toView(frame, sample);
    const ahead = previous
      ? Math.max(
          MIN_AHEAD_METRES,
          ((sample.time - previous.time) / 1000) * MAX_SPEED_METRES_PER_SECOND
        )
      : 0;
    const behind = Math.ceil(BEHIND_METRES / step);
    const { segment, position } = nearestPosition(outline, {
      target,
      first: previous ? previous.segment - behind : 0,
      total: previous ? Math.min(behind + Math.ceil(ahead / step) + 1, count) : count
    });

    if (!previous) {
      distance = position > length / 2 ? position - length : position;
    } else {
      let delta = position - previous.position;
      if (delta < -length / 2) delta += length;
      else if (delta > length / 2) delta -= length;
      distance += delta;
    }
    previous = { time: sample.time, segment, position };
    result.push({ time: sample.time, distance });
  }
  return result;
};
