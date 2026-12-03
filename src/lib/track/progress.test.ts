// @vitest-environment node
import { anchorToLaps, resampleProgress } from './progress';

describe('anchorToLaps', () => {
  // Projection reads 2% short; laps start every 100 s on a 1000 m track
  const length = 1000;
  const progress = Array.from({ length: 31 }, (_, index) => ({
    time: index * 10_000,
    distance: index * 100 * 0.98
  }));
  const laps = [1, 2, 3, 4].map(lapNumber => ({
    lapNumber,
    startTime: (lapNumber - 1) * 100_000
  }));

  it('puts the car exactly (n − 1) laps on at each lap start from lap 2', () => {
    const anchored = anchorToLaps(progress, { laps, length });

    expect(anchored[10].distance).toBeCloseTo(1000);
    expect(anchored[20].distance).toBeCloseTo(2000);
    expect(anchored[30].distance).toBeCloseTo(3000);
  });

  it('spreads the correction linearly between lap starts and holds it before lap 2', () => {
    const anchored = anchorToLaps(progress, { laps, length });

    expect(anchored[15].distance).toBeCloseTo(1500);
    // Before lap 2 the lap-2 correction (+20 m) is held
    expect(anchored[0].distance).toBeCloseTo(20);
    expect(anchored[5].distance).toBeCloseTo(510);
  });

  it('skips laps with no start time and leaves a series with no anchors alone', () => {
    const anchored = anchorToLaps(progress, {
      laps: [{ lapNumber: 2, startTime: null }, ...laps.slice(2)],
      length
    });

    expect(anchored[20].distance).toBeCloseTo(2000);
    expect(anchorToLaps(progress, { laps: [], length })).toBe(progress);
  });
});

describe('resampleProgress', () => {
  it('gives one value a second from `from` to `until`, held before the first sample', () => {
    const progress = [
      { time: 1500, distance: 0 },
      { time: 2500, distance: 100 },
      { time: 3500, distance: 200 },
      { time: 4500, distance: 300 },
      { time: 5500, distance: 400 },
      { time: 6500, distance: 500 },
      { time: 7500, distance: 600 }
    ];
    const series = resampleProgress(progress, { from: 0, until: 6000 });

    expect(series).toHaveLength(7);
    expect(series[0]).toBe(series[1]);
    expect(series[4]).toBeCloseTo(250);
  });

  it('never goes backwards', () => {
    const progress = [0, 50, 100, 80, 150, 200, 190, 250, 300].map((distance, index) => ({
      time: index * 500,
      distance
    }));
    const series = resampleProgress(progress, { from: 0, until: 4000 });

    series.slice(1).forEach((value, index) => expect(value).toBeGreaterThanOrEqual(series[index]));
  });

  it('smooths over nearby samples only, so sparse points stay where they are', () => {
    // Lap starts filled in from timing, 100 s apart
    const progress = [0, 1000, 2000, 3000].map((distance, index) => ({
      time: index * 100_000,
      distance
    }));
    const series = resampleProgress(progress, { from: 0, until: 300_000 });

    expect(series[100]).toBe(1000);
    expect(series[200]).toBe(2000);
  });

  it('stops at `until` (a retirement) and is empty without samples', () => {
    const progress = [
      { time: 0, distance: 0 },
      { time: 100_000, distance: 5000 }
    ];

    expect(resampleProgress(progress, { from: 0, until: 9_500 })).toHaveLength(10);
    expect(resampleProgress([], { from: 0, until: 10_000 })).toEqual([]);
  });
});
