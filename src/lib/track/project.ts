import { nearestOnSegment, Point } from './geometry';
import { toView } from './outline';
import { LocationPoint, Outline, Progress } from './types';

// Only search this far ahead of the last projection (and a little behind it, for a car rolling
// back), so a car never jumps to a nearby part of the track: the other side of a hairpin, or
// Suzuka's crossover. Widened ahead when samples are far apart in time.
const MIN_AHEAD_METRES = 300;
const BEHIND_METRES = 50;
const MAX_SPEED_METRES_PER_SECOND = 100;

/* Nearest outline position (metres from the line) to `target`, searching the given segments */
const nearestPosition = (
  outline: Outline,
  search: { target: Point; segments: Iterable<number> }
) => {
  const { points, length, step } = outline;
  const count = points.length / 2;
  let best = { segment: 0, position: 0, distanceSquared: Infinity };
  for (const segment of search.segments) {
    const next = (segment + 1) % count;
    const { t, distanceSquared } = nearestOnSegment(search.target, {
      a: [points[segment * 2], points[segment * 2 + 1]],
      b: [points[next * 2], points[next * 2 + 1]]
    });
    if (distanceSquared < best.distanceSquared) {
      const segmentLength = segment === count - 1 ? length - segment * step : step;
      best = { segment, position: segment * step + t * segmentLength, distanceSquared };
    }
  }
  return best;
};

/* Segment indices from `behind` before `center` to `ahead` after it, wrapping, each once */
function* around(
  center: number,
  { behind, ahead, count }: { behind: number; ahead: number; count: number }
) {
  const span = Math.min(behind + ahead, count - 1);
  for (let offset = -behind; offset <= span - behind; offset++) {
    yield (((center + offset) % count) + count) % count;
  }
}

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
    const segments = previous
      ? around(previous.segment, {
          behind: Math.ceil(BEHIND_METRES / step),
          ahead: Math.ceil(ahead / step),
          count
        })
      : Array.from({ length: count }, (_, index) => index);
    const { segment, position } = nearestPosition(outline, { target, segments });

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
