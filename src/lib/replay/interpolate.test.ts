// @vitest-environment node
import { decodeTimeline } from './decode';
import { distanceAt, lastAtOrBefore, pointAt } from './interpolate';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const series = (...values: number[]) => Float32Array.from(values);

describe('lastAtOrBefore', () => {
  it('finds the last value at or before, or -1', () => {
    const sorted = [0, 10, 10, 20];

    expect(lastAtOrBefore(sorted, -1)).toBe(-1);
    expect(lastAtOrBefore(sorted, 0)).toBe(0);
    expect(lastAtOrBefore(sorted, 10)).toBe(2);
    expect(lastAtOrBefore(sorted, 15)).toBe(2);
    expect(lastAtOrBefore(sorted, 99)).toBe(3);
    expect(lastAtOrBefore([], 5)).toBe(-1);
  });
});

describe('distanceAt', () => {
  it('hits every sample exactly at its second', () => {
    const progress = series(0, 40, 95, 160, 200);

    [0, 1, 2, 3, 4].forEach(second => expect(distanceAt(progress, second)).toBe(progress[second]));
  });

  it('holds the first value before the start and the last after the series ends', () => {
    const progress = series(-20, 30, 80);

    expect(distanceAt(progress, -5)).toBe(-20);
    expect(distanceAt(progress, 2)).toBe(80);
    expect(distanceAt(progress, 500)).toBe(80);
  });

  it('is linear at a steady speed', () => {
    const progress = series(0, 50, 100, 150);

    expect(distanceAt(progress, 1.5)).toBeCloseTo(75);
    expect(distanceAt(progress, 0.25)).toBeCloseTo(12.5);
  });

  it('never runs backwards or overshoots a sample, even through a stop', () => {
    const progress = series(0, 0, 100, 100, 100, 300, 310, 900);
    let previous = -Infinity;
    for (let time = 0; time <= 7; time += 0.01) {
      const distance = distanceAt(progress, time)!;
      const index = Math.min(Math.floor(time), 6);
      expect(distance).toBeGreaterThanOrEqual(previous - 1e-3);
      expect(distance).toBeGreaterThanOrEqual(progress[index] - 1e-3);
      expect(distance).toBeLessThanOrEqual(progress[index + 1] + 1e-3);
      previous = distance;
    }
    // Parked: stays put between equal samples
    expect(distanceAt(progress, 3.5)).toBe(100);
  });

  it('works with one sample and returns undefined with none', () => {
    expect(distanceAt(series(42), 3)).toBe(42);
    expect(distanceAt(series(), 3)).toBeUndefined();
  });
});

describe('pointAt', () => {
  const { track } = decodeTimeline(sampleTimeline);

  it('starts on the first outline point', () => {
    expect(pointAt(track, 0)).toEqual({ x: 0, y: 0 });
  });

  it('interpolates between the outline points either side', () => {
    expect(pointAt(track, 7.5)).toEqual({ x: 7.5, y: 0 });
    expect(pointAt(track, 35)).toEqual({ x: 35, y: 0 });
  });

  it('runs the shorter closing segment back to the start', () => {
    // 3 m from the last point (35, 0) back to (0, 0)
    expect(pointAt(track, 36.5).x).toBeCloseTo(17.5);
  });

  it('wraps race distance round the lap, including negative grid distances', () => {
    expect(pointAt(track, 38 * 3 + 7.5)).toEqual(pointAt(track, 7.5));
    expect(pointAt(track, -30.5).x).toBeCloseTo(7.5);
  });
});
