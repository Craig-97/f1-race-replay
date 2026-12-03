/* Plane geometry helpers for the track outline. Points are [x, y] pairs. */

export type Point = [number, number];

/* Drops points identical to the one before */
export const dropDuplicates = (points: Point[]) =>
  points.filter(
    (point, index) =>
      index === 0 || point[0] !== points[index - 1][0] || point[1] !== points[index - 1][1]
  );

/* Moving average over `window` points (odd), treating the points as a closed loop */
export const smoothClosed = (points: Point[], window: number) => {
  const half = Math.floor(window / 2);
  const count = points.length;
  return points.map((_, index): Point => {
    let x = 0;
    let y = 0;
    for (let offset = -half; offset <= half; offset++) {
      const [px, py] = points[(index + offset + count) % count];
      x += px;
      y += py;
    }
    return [x / window, y / window];
  });
};

/* Cumulative arc length at each point of a closed loop, plus the loop's total length */
export const arcLengths = (points: Point[]) => {
  const lengths = [0];
  for (let index = 1; index <= points.length; index++) {
    const [ax, ay] = points[index - 1];
    const [bx, by] = points[index % points.length];
    lengths.push(lengths[index - 1] + Math.hypot(bx - ax, by - ay));
  }
  return { lengths: lengths.slice(0, -1), total: lengths[points.length] };
};

/* Nearest point to `target` on segment a→b: the fraction along it and the squared distance */
export const nearestOnSegment = (target: Point, segment: { a: Point; b: Point }) => {
  const [ax, ay] = segment.a;
  const dx = segment.b[0] - ax;
  const dy = segment.b[1] - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.min(1, Math.max(0, ((target[0] - ax) * dx + (target[1] - ay) * dy) / lengthSquared));
  const ex = ax + t * dx - target[0];
  const ey = ay + t * dy - target[1];
  return { t, distanceSquared: ex * ex + ey * ey };
};

/* The angle (radians) of the points' principal axis, the direction they spread most along */
export const principalAngle = (points: Point[]) => {
  const count = points.length;
  const mx = points.reduce((sum, [x]) => sum + x, 0) / count;
  const my = points.reduce((sum, [, y]) => sum + y, 0) / count;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const [x, y] of points) {
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
    sxy += (x - mx) * (y - my);
  }
  return 0.5 * Math.atan2(2 * sxy, sxx - syy);
};

const perpendicularDistance = (point: Point, segment: { a: Point; b: Point }) =>
  Math.sqrt(nearestOnSegment(point, segment).distanceSquared);

/* Ramer-Douglas-Peucker simplification of an open polyline */
export const simplify = (points: Point[], tolerance: number): Point[] => {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    let furthest = -1;
    let furthestDistance = tolerance;
    for (let index = first + 1; index < last; index++) {
      const distance = perpendicularDistance(points[index], { a: points[first], b: points[last] });
      if (distance > furthestDistance) {
        furthest = index;
        furthestDistance = distance;
      }
    }
    if (furthest !== -1) {
      keep[furthest] = 1;
      stack.push([first, furthest], [furthest, last]);
    }
  }
  return points.filter((_, index) => keep[index]);
};

/* RDP with the smallest tolerance that brings the polyline down to `maxPoints` or fewer */
export const simplifyTo = (points: Point[], maxPoints: number) => {
  if (points.length <= maxPoints) return points;
  let low = 0;
  let high = 1;
  while (simplify(points, high).length > maxPoints) high *= 2;
  for (let step = 0; step < 20; step++) {
    const middle = (low + high) / 2;
    if (simplify(points, middle).length > maxPoints) low = middle;
    else high = middle;
  }
  return simplify(points, high);
};
