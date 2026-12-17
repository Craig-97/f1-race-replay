import { MissingDataError } from '~/lib/errors';
import {
  arcLengths,
  dropDuplicates,
  nearestOnSegment,
  Point,
  principalAngle,
  simplifyTo,
  smoothClosed
} from './geometry';
import { MAP_ROTATION } from './orientation';
import { LocationPoint, Outline, TrackFrame } from './types';

/* Metres between outline points */
export const STEP = 5;
const VIEW_WIDTH = 1000;
// Room round the track inside the viewBox, so a thick stroke and car dots aren't clipped
const PADDING = 30;
const MAX_PATH_POINTS = 300;
// OpenF1 locations are in decimetres
const DECIMETRES_PER_METRE = 10;
const MIN_LAP_SAMPLES = 20;

const round1 = (value: number) => Math.round(value * 10) / 10;

/* A sample's position in metres */
const toMetres = ({ x, y }: Pick<LocationPoint, 'x' | 'y'>): Point => [
  x / DECIMETRES_PER_METRE,
  y / DECIMETRES_PER_METRE
];

/* Where the car was at `time`, interpolated between the samples either side */
const positionAt = (samples: LocationPoint[], time: number): Point => {
  const after = samples.findIndex(sample => sample.time >= time);
  if (after === -1) return toMetres(samples[samples.length - 1]);
  if (after === 0) return toMetres(samples[0]);
  const a = samples[after - 1];
  const b = samples[after];
  const t = (time - a.time) / (b.time - a.time);
  const [ax, ay] = toMetres(a);
  const [bx, by] = toMetres(b);
  return [ax + t * (bx - ax), ay + t * (by - ay)];
};

/* Arc position on the closed loop nearest to `target` */
const arcPositionOf = (target: Point, loop: { points: Point[]; lengths: number[] }) => {
  const { points, lengths } = loop;
  let best = { distanceSquared: Infinity, position: 0 };
  points.forEach((a, index) => {
    const b = points[(index + 1) % points.length];
    const { t, distanceSquared } = nearestOnSegment(target, { a, b });
    if (distanceSquared < best.distanceSquared) {
      best = {
        distanceSquared,
        position: lengths[index] + t * Math.hypot(b[0] - a[0], b[1] - a[1])
      };
    }
  });
  return best.position;
};

/* The point at arc position `position` along the closed loop */
const pointAtArc = (position: number, loop: { points: Point[]; lengths: number[] }): Point => {
  const { points, lengths } = loop;
  let low = 0;
  let high = lengths.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (lengths[middle] <= position) low = middle;
    else high = middle - 1;
  }
  const a = points[low];
  const b = points[(low + 1) % points.length];
  const segment = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t = segment === 0 ? 0 : (position - lengths[low]) / segment;
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
};

/*
 * The one orientation step: turns the track to its broadcast map orientation (MAP_ROTATION), or
 * for circuits not in the table so its long side is horizontal; flips y for SVG and scales it
 * into the viewBox
 */
const fitToView = (points: Point[], circuitKey: number | undefined) => {
  const mapRotation = circuitKey === undefined ? undefined : MAP_ROTATION[circuitKey];
  // Points are turned by -angle below, so the map's anticlockwise rotation is negated
  const angle = mapRotation === undefined ? principalAngle(points) : (-mapRotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rotated = points.map(([x, y]): Point => [x * cos + y * sin, -(-x * sin + y * cos)]);
  const xs = rotated.map(([x]) => x);
  const ys = rotated.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const scale = (VIEW_WIDTH - 2 * PADDING) / (Math.max(...xs) - minX);
  const frame: TrackFrame = { cos, sin, minX, minY, scale, padding: PADDING };
  const height = Math.ceil((Math.max(...ys) - minY) * scale + 2 * PADDING);
  return { frame, height };
};

const metresToView = (frame: TrackFrame, [x, y]: Point): Point => {
  const rx = x * frame.cos + y * frame.sin;
  const ry = -(-x * frame.sin + y * frame.cos);
  return [
    (rx - frame.minX) * frame.scale + frame.padding,
    (ry - frame.minY) * frame.scale + frame.padding
  ];
};

/* Converts an OpenF1 location (decimetres) to the outline's viewBox units */
export const toView = (frame: TrackFrame, sample: Pick<LocationPoint, 'x' | 'y'>) =>
  metresToView(frame, toMetres(sample));

/*
 * A closed SVG path through outline points ([x0, y0, x1, y1, …]), simplified to at most
 * `maxPoints` points and rounded to `decimals`. It starts at the first point (the timing line).
 */
export const outlinePath = (
  points: number[],
  { maxPoints, decimals }: { maxPoints: number; decimals: number }
) => {
  const pairs = Array.from({ length: points.length / 2 }, (_, index): Point => [
    points[index * 2],
    points[index * 2 + 1]
  ]);
  const factor = 10 ** decimals;
  const round = (value: number) => Math.round(value * factor) / factor;
  const kept = simplifyTo([...pairs, pairs[0]], maxPoints + 1).slice(0, -1);
  const commands = kept.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`);
  return `${commands.join('')}Z`;
};

/*
 * The track outline from one clean lap of location samples: smoothed, closed, resampled every
 * 5 m from the timing line (the car's position at the lap's start), turned to the circuit's map
 * orientation (`circuitKey`) and scaled into a 1000-unit-wide viewBox. `samples` may extend past
 * the lap; only those within it are used. Throws MissingDataError when the lap has fewer than 20
 * samples once a sample repeating the one before it is dropped.
 */
export const buildOutline = (
  samples: LocationPoint[],
  lap: { startTime: number; duration: number; circuitKey?: number }
): Outline => {
  const endTime = lap.startTime + lap.duration * 1000;
  const lapPoints = dropDuplicates(
    samples.filter(sample => sample.time >= lap.startTime && sample.time <= endTime).map(toMetres)
  );
  if (lapPoints.length < MIN_LAP_SAMPLES) {
    throw new MissingDataError(`too few location samples for an outline (${lapPoints.length})`);
  }

  const smoothed = smoothClosed(lapPoints, 3);
  const { lengths, total: length } = arcLengths(smoothed);
  const loop = { points: smoothed, lengths };
  const origin = arcPositionOf(positionAt(samples, lap.startTime), loop);
  const count = Math.ceil(length / STEP);
  const resampled = Array.from({ length: count }, (_, index) =>
    pointAtArc((origin + index * STEP) % length, loop)
  );

  const { frame, height } = fitToView(resampled, lap.circuitKey);
  const view = resampled.map(point => metresToView(frame, point));
  const points = view.flatMap(([x, y]) => [round1(x), round1(y)]);
  const [[x0, y0], [x1, y1]] = view;

  return {
    length: round1(length),
    step: STEP,
    points,
    path: outlinePath(points, { maxPoints: MAX_PATH_POINTS, decimals: 1 }),
    viewBox: [0, 0, VIEW_WIDTH, height],
    startAngle: round1((Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI),
    // OpenF1's x and y run east and north; `fitToView` turns (0, 1) into (sin, -cos)
    north: round1((Math.atan2(-frame.cos, frame.sin) * 180) / Math.PI),
    frame
  };
};

/* The fastest timed lap that isn't an out-lap from the pits: the cleanest trace of the track */
export const fastestLap = <
  L extends { startTime: number | null; duration: number | null; isPitOutLap: boolean }
>(
  laps: L[]
) =>
  laps.reduce<(L & { startTime: number; duration: number }) | undefined>((best, lap) => {
    if (lap.startTime === null || lap.duration === null || lap.isPitOutLap) return best;
    return !best || lap.duration < best.duration
      ? (lap as L & { startTime: number; duration: number })
      : best;
  }, undefined);
