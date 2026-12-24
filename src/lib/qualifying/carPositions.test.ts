import { LocationSample } from '~/lib/replay/inputs';
import { buildOutline } from '~/lib/track';
import { carPositions, carPositionStats } from './carPositions';
import { circle, drive } from '~/test/tracks';

const LENGTH = 5000;
const shape = circle(LENGTH);
const outline = buildOutline(drive(shape, { from: 0, to: LENGTH, speed: 50 }), {
  startTime: 0,
  duration: LENGTH / 50
});

const of = (samples: { time: number; x: number; y: number }[]) =>
  samples.map(sample => ({ driverNumber: 1, ...sample }) as LocationSample);
const parked = ({ from, to, at }: { from: number; to: number; at: number }) => {
  const [x, y] = shape.at(at);
  return Array.from({ length: to - from + 1 }, (_, index) => ({
    time: (from + index) * 1000,
    x: Math.round(x * 10),
    y: Math.round(y * 10)
  }));
};
const lapFrom = (second: number) =>
  drive(shape, { from: 0, to: LENGTH, speed: 50, startTime: second * 1000 });
const place = (samples: { time: number; x: number; y: number }[], seconds: number) =>
  carPositions(of(samples), { outline, t0: 0, end: seconds * 1000 });

describe('carPositions', () => {
  it('has a car parked, then driving its lap, then parked again', () => {
    const series = place(
      [
        ...parked({ from: 0, to: 60, at: 0 }),
        ...lapFrom(60),
        ...parked({ from: 161, to: 200, at: 0 })
      ],
      200
    );
    expect(series).toHaveLength(201);
    expect(series[50] - series[0]).toBeLessThan(1);
    expect(series[110] - series[60]).toBeCloseTo(2500, -2);
    expect(series[200] - series[0]).toBeCloseTo(LENGTH, -2);
  });

  it('never goes backwards, and leaves out the 0, 0 OpenF1 sends before it has a position', () => {
    const zero = Array.from({ length: 5 }, (_, index) => ({ time: index * 1000, x: 0, y: 0 }));
    const series = place([...zero, ...lapFrom(10)], 100);
    expect(series.every((metres, index) => index === 0 || metres >= series[index - 1])).toBe(true);
    expect(series[60] - series[10]).toBeCloseTo(2500, -2);
  });

  it('waits where it was parked over a gap until it has to leave', () => {
    const series = place(
      [
        ...parked({ from: 0, to: 60, at: 0 }),
        ...lapFrom(200).filter(({ time }) => time >= 240_000)
      ],
      290
    );
    expect(series[180] - series[0]).toBeLessThan(1);
    expect(series[240] - series[0]).toBeCloseTo(2000, -2);
  });

  it('is empty for a car never seen', () => {
    expect(place([], 100)).toEqual([]);
  });
});

describe('carPositionStats', () => {
  const samples = lapFrom(10);
  const statsOf = (startTime: number) =>
    carPositionStats(place(samples, 120), {
      samples: of(samples),
      laps: [
        {
          driverNumber: 1,
          lapNumber: 2,
          startTime,
          duration: 100,
          sectors: [null, null, null],
          isPitOutLap: false
        }
      ],
      length: LENGTH,
      t0: 0
    });

  it('says how many positions a second there are, and whether timed laps start on the line', () => {
    expect(statsOf(10_000)).toMatchObject({ lapStarts: 1, roughLapStarts: 0 });
    expect(statsOf(10_000).positionRate).toBeCloseTo(4, 0);
    expect(statsOf(40_000)).toMatchObject({ lapStarts: 1, roughLapStarts: 1 });
  });
});
