// @vitest-environment node
import { CarSample, Lap } from '~/lib/openf1';
import { TELEMETRY_STEPS } from '~/lib/season';
import { buildTelemetry, quickestLap } from './buildTelemetry';

const lap = (fields: Partial<Lap> = {}) => ({
  driverNumber: 1,
  lapNumber: 7,
  startTime: 10_000,
  duration: 60,
  sectors: [null, null, null] as Lap['sectors'],
  isPitOutLap: false,
  ...fields
});

/* 4 samples a second from 1 s before the lap to 1 s after: 180 km/h, then 360 from halfway */
const samples: CarSample[] = Array.from({ length: 4 * 62 + 1 }, (_, index) => {
  const time = 9_000 + index * 250;
  const fast = time >= 40_000;
  return {
    time,
    speed: fast ? 360 : 180,
    throttle: fast ? 104 : 50,
    brake: fast ? 0 : 100,
    gear: fast ? 8 : 4
  };
});

describe('buildTelemetry', () => {
  const telemetry = buildTelemetry(samples, lap() as Parameters<typeof buildTelemetry>[1])!;

  it('works out the distance from speed and samples it evenly', () => {
    // 30 s at 50 m/s and 30 s at 100 m/s
    expect(telemetry.length).toBeGreaterThan(4480);
    expect(telemetry.length).toBeLessThan(4520);
    expect(telemetry.speed).toHaveLength(TELEMETRY_STEPS);
    // A third of the distance is halfway through the time
    expect(telemetry.speed[Math.floor(TELEMETRY_STEPS * 0.32)]).toBe(180);
    expect(telemetry.speed[Math.ceil(TELEMETRY_STEPS * 0.35)]).toBe(360);
  });

  it('keeps gears whole, and throttle and brake within 0 to 100', () => {
    expect(new Set(telemetry.gear)).toEqual(new Set([4, 8]));
    expect(Math.max(...telemetry.throttle)).toBe(100);
    expect(new Set(telemetry.brake)).toEqual(new Set([0, 100]));
  });

  it('ends on the last values when the feed stops before the line', () => {
    // Speeds whose distances don't add up to round numbers
    const uneven = samples.map((sample, index) => ({
      ...sample,
      speed: sample.speed - (index % 7)
    }));
    for (let short = 5; short < 120; short++) {
      const cut = buildTelemetry(
        uneven.slice(0, -short),
        lap() as Parameters<typeof buildTelemetry>[1]
      )!;
      expect(cut.gear.at(-1)).toBe(8);
    }
  });

  it('is null when the feed dropped out', () => {
    expect(
      buildTelemetry(samples.slice(0, 50), lap() as Parameters<typeof buildTelemetry>[1])
    ).toBeNull();
  });
});

describe('quickestLap', () => {
  it("is the driver's quickest timed lap with a start", () => {
    const laps = [
      lap({ lapNumber: 1, duration: 61 }),
      lap({ lapNumber: 2, duration: 59 }),
      lap({ lapNumber: 3, duration: null }),
      lap({ lapNumber: 4, duration: 58, startTime: null }),
      lap({ lapNumber: 5, duration: 50, driverNumber: 2 })
    ];

    expect(quickestLap(laps, 1)?.lapNumber).toBe(2);
    expect(quickestLap(laps, 3)).toBeUndefined();
  });
});
