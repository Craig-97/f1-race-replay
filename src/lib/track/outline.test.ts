// @vitest-environment node
import { MissingDataError } from '~/lib/errors';
import { buildOutline, fastestLap, outlinePath, toView } from './outline';
import { Outline } from './types';
import abuDhabiLap from '~/test/fixtures/abu-dhabi-lap.json';
import { circle, drive, polygon } from '~/test/tracks';

const pointsOf = (outline: Outline) =>
  Array.from({ length: outline.points.length / 2 }, (_, index): [number, number] => [
    outline.points[index * 2],
    outline.points[index * 2 + 1]
  ]);

/* Metres between consecutive outline points (not the closing one) */
const spacings = (outline: Outline) => {
  const points = pointsOf(outline);
  return points
    .slice(1)
    .map(
      ([x, y], index) =>
        Math.hypot(x - points[index][0], y - points[index][1]) / outline.frame.scale
    );
};

describe('buildOutline', () => {
  // A 1 km circle lapped in 20 s; samples run a little either side of the lap
  const ring = circle(1000);
  const samples = drive(ring, { from: -100, to: 1100, speed: 50, startTime: -2000 });
  const outline = buildOutline(samples, { startTime: 0, duration: 20 });

  it('measures the lap length', () => {
    expect(outline.length).toBeGreaterThan(995);
    expect(outline.length).toBeLessThan(1001);
  });

  it('resamples every 5 m', () => {
    expect(outline.step).toBe(5);
    expect(outline.points).toHaveLength(Math.ceil(outline.length / 5) * 2);
    for (const spacing of spacings(outline)) expect(spacing).toBeCloseTo(5, 0);
  });

  it('starts at the car’s position when the lap starts', () => {
    const [x, y] = toView(outline.frame, { x: ring.at(0)[0] * 10, y: ring.at(0)[1] * 10 });
    const metresAway =
      Math.hypot(outline.points[0] - x, outline.points[1] - y) / outline.frame.scale;
    expect(metresAway).toBeLessThan(1);
  });

  it('fits a 1000-unit-wide viewBox with the start angle along the direction of travel', () => {
    const [x0, y0, x1, y1] = outline.points;
    const xs = outline.points.filter((_, index) => index % 2 === 0);

    expect(outline.viewBox).toEqual([0, 0, 1000, expect.any(Number)]);
    expect(Math.min(...xs)).toBeCloseTo(30, 0);
    expect(Math.max(...xs)).toBeCloseTo(970, 0);
    const radians = (outline.startAngle * Math.PI) / 180;
    expect(Math.cos(radians)).toBeCloseTo((x1 - x0) / Math.hypot(x1 - x0, y1 - y0), 1);
    expect(Math.sin(radians)).toBeCloseTo((y1 - y0) / Math.hypot(x1 - x0, y1 - y0), 1);
  });

  it('draws a closed, simplified path with one decimal', () => {
    const commands = outline.path.match(/[ML]/g) ?? [];

    expect(outline.path).toMatch(/^M[\d.]+ [\d.]+(L[\d.]+ [\d.]+)+Z$/);
    expect(commands.length).toBeLessThanOrEqual(300);
    expect(outline.path).not.toMatch(/\.\d{2}/);
  });

  it('handles an L-shaped track and turns its long side horizontal', () => {
    const shape = polygon([
      [0, 0],
      [600, 0],
      [600, 200],
      [200, 200],
      [200, 600],
      [0, 600]
    ]);
    const lShape = buildOutline(drive(shape, { from: 0, to: shape.length, speed: 40 }), {
      startTime: 0,
      duration: shape.length / 40
    });

    // Smoothing rounds the six corners off a little
    expect(lShape.length).toBeGreaterThan(2370);
    expect(lShape.length).toBeLessThanOrEqual(2400);
    for (const spacing of spacings(lShape)) expect(spacing).toBeCloseTo(5, 0);
    expect(lShape.viewBox[3]).toBeLessThanOrEqual(1000);
  });

  it('builds a real lap (2025 Abu Dhabi) close to the circuit’s 5.28 km', () => {
    const { lap, samples: rows } = abuDhabiLap;
    const real = buildOutline(
      rows.map(([offset, x, y]) => ({ time: lap.startTime + offset, x, y })),
      lap
    );

    expect(real.length).toBeGreaterThan(5100);
    expect(real.length).toBeLessThan(5300);
    expect(real.viewBox[3]).toBeLessThan(1000);
  });

  it('turns a circuit to its broadcast map orientation from the table', () => {
    // A 2 km × 500 m rectangle along x, driven anticlockwise from the middle of its bottom side
    const shape = polygon([
      [0, 0],
      [2000, 0],
      [2000, 500],
      [0, 500]
    ]);
    const lap = { startTime: 0, duration: shape.length / 50 };
    const samples = drive(shape, { from: 1000, to: 1000 + shape.length, speed: 50 });
    // Las Vegas turns 90° anticlockwise: the long side stands up
    const vegas = buildOutline(samples, { ...lap, circuitKey: 152 });
    const unlisted = buildOutline(samples, { ...lap, circuitKey: 9999 });

    expect(vegas.viewBox[3]).toBeGreaterThan(3000);
    // Anticlockwise and y down: the first side (along +x) now runs up the page
    expect(vegas.startAngle).toBeCloseTo(-90, 0);
    expect(unlisted.viewBox[3]).toBeLessThan(400);
  });

  it('points north (OpenF1’s +y) up the page unturned, and turns it with the map', () => {
    const shape = polygon([
      [0, 0],
      [2000, 0],
      [2000, 500],
      [0, 500]
    ]);
    const lap = { startTime: 0, duration: shape.length / 50 };
    const samples = drive(shape, { from: 1000, to: 1000 + shape.length, speed: 50 });
    const direction = (degrees: number) => {
      const radians = (degrees * Math.PI) / 180;
      return [Math.cos(radians), Math.sin(radians)];
    };
    const [upX, upY] = direction(buildOutline(samples, { ...lap, circuitKey: 9999 }).north);
    // Las Vegas turns 90° anticlockwise: east is up the page, so north points left
    const [vegasX, vegasY] = direction(buildOutline(samples, { ...lap, circuitKey: 152 }).north);

    expect(upX).toBeCloseTo(0, 5);
    expect(upY).toBeCloseTo(-1, 5);
    expect(vegasX).toBeCloseTo(-1, 5);
    expect(vegasY).toBeCloseTo(0, 5);
  });

  it('refuses a lap with too few samples as missing data', () => {
    const build = () => buildOutline(samples, { startTime: 0, duration: 1 });

    expect(build).toThrow(MissingDataError);
    expect(build).toThrow('too few location samples for an outline (5)');
  });
});

describe('fastestLap', () => {
  it('picks the quickest timed lap that is not a pit out-lap', () => {
    const laps = [
      { lapNumber: 1, startTime: 0, duration: 95, isPitOutLap: false },
      { lapNumber: 2, startTime: 95, duration: 80, isPitOutLap: true },
      { lapNumber: 3, startTime: 175, duration: null, isPitOutLap: false },
      { lapNumber: 4, startTime: null, duration: 70, isPitOutLap: false },
      { lapNumber: 5, startTime: 260, duration: 89, isPitOutLap: false },
      { lapNumber: 6, startTime: 349, duration: 90, isPitOutLap: false }
    ];
    expect(fastestLap(laps)?.lapNumber).toBe(5);
    expect(fastestLap([])).toBeUndefined();
  });
});

describe('outlinePath', () => {
  // A 100-point circle
  const points = Array.from({ length: 100 }, (_, index) => [
    500 + 400 * Math.cos((index / 100) * 2 * Math.PI),
    500 + 400 * Math.sin((index / 100) * 2 * Math.PI)
  ]).flat();

  it('starts at the first point, keeps at most maxPoints and rounds to whole units', () => {
    const path = outlinePath(points, { maxPoints: 40, decimals: 0 });

    expect(path.startsWith('M900 500L')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
    expect((path.match(/[ML]/g) ?? []).length).toBeLessThanOrEqual(40);
    expect(path).toMatch(/^M\d+ \d+(L\d+ \d+)+Z$/);
  });
});
