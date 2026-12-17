import { Point } from './geometry';
import { Outline } from './types';

/*
 * Two outlines further apart than this (metres, `layoutDistance`) are different layouts. The
 * same layout in different seasons differs by a few metres (where the cars ran, GPS noise); a
 * changed corner or chicane moves the track by tens of metres or more.
 */
export const SAME_LAYOUT_MAX_METRES = 20;

/* An outline's points back in OpenF1's own metres, before `buildOutline` turned and scaled them */
const toMetres = ({ points, frame }: Pick<Outline, 'points' | 'frame'>): Point[] =>
  Array.from({ length: points.length / 2 }, (_, index): Point => {
    const rx = (points[index * 2] - frame.padding) / frame.scale + frame.minX;
    // `buildOutline` flips y for SVG
    const ry = -((points[index * 2 + 1] - frame.padding) / frame.scale + frame.minY);
    return [rx * frame.cos - ry * frame.sin, rx * frame.sin + ry * frame.cos];
  });

/* Points moved so their centroid is at the origin: the same track sits at the same place */
const centred = (points: Point[]) => {
  const cx = points.reduce((sum, [x]) => sum + x, 0) / points.length;
  const cy = points.reduce((sum, [, y]) => sum + y, 0) / points.length;
  return points.map(([x, y]): Point => [x - cx, y - cy]);
};

/* The furthest any point of `from` is from its nearest point of `to` */
const furthest = (from: Point[], to: Point[]) =>
  Math.max(
    ...from.map(([x, y]) =>
      Math.sqrt(Math.min(...to.map(([tx, ty]) => (x - tx) ** 2 + (y - ty) ** 2)))
    )
  );

/*
 * How far apart two outlines of a circuit are, in metres: the furthest any part of either track
 * is from the other (Hausdorff distance), after centring both. Compared in OpenF1's coordinates,
 * so a different map orientation or scale doesn't count. Outline points are 5 m apart, so the
 * same track measures within a few metres.
 */
export const layoutDistance = (
  a: Pick<Outline, 'points' | 'frame'>,
  b: Pick<Outline, 'points' | 'frame'>
) => {
  const pointsA = centred(toMetres(a));
  const pointsB = centred(toMetres(b));
  return Math.max(furthest(pointsA, pointsB), furthest(pointsB, pointsA));
};
