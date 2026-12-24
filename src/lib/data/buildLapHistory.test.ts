// @vitest-environment node
import { buildClassification } from './buildClassification';
import { buildLapHistory } from './buildLapHistory';
import { laps, LIGHTS_OUT, results, stints } from '~/test/fixtures/replayRace';

const classification = buildClassification({ results, drivers: [], grid: [] });
const history = buildLapHistory({ laps, stints, classification })!;
const driver = (driverNumber: number) =>
  history.drivers.find(own => own.driverNumber === driverNumber)!;

describe('buildLapHistory', () => {
  it('lists drivers in finishing order with the laps each completed', () => {
    expect(history).toMatchObject({ startedAt: LIGHTS_OUT, totalLaps: 3 });
    expect(history.drivers.map(own => [own.driverNumber, own.ends.length])).toEqual([
      [1, 3],
      [3, 2],
      // Retired on lap 2
      [2, 1]
    ]);
  });

  it('ends each lap where the next one starts, in ms from the start', () => {
    // 1 km laps at 50 m/s from 10 m behind the line
    expect(driver(1).ends).toEqual([20_200, 40_200, 60_200]);
    expect(driver(1).times).toEqual([20_200, 20_000, 20_000]);
  });

  it("ends a stint OpenF1 leaves open at the driver's last lap", () => {
    expect(driver(1).stints).toEqual([{ firstLap: 1, lastLap: 3, compound: 'medium' }]);
    expect(driver(3).stints).toEqual([
      { firstLap: 1, lastLap: 1, compound: 'soft' },
      { firstLap: 2, lastLap: 2, compound: 'hard' }
    ]);
  });

  // OpenF1 gives a disqualified car 0 laps (2025 Las Vegas: Norris and Piastri, all 50 done)
  it('keeps the laps of a car disqualified after the race', () => {
    const disqualified = classification.map(row =>
      row.driverNumber === 3 ? { ...row, position: null, laps: 0, status: 'dsq' as const } : row
    );
    const own = buildLapHistory({ laps, stints, classification: disqualified })!.drivers;
    expect(own.find(({ driverNumber }) => driverNumber === 3)?.ends).toHaveLength(2);
  });

  // 2025 Monaco: Bearman's first stint is laps 1 to 0, his tyres changed on the grid
  it('leaves out a stint with no laps', () => {
    const [first] = stints.filter(stint => stint.driverNumber === 1);
    const changed = [
      { ...first, stintNumber: 0, compound: 'soft' as const, lapStart: 1, lapEnd: 0 },
      ...stints
    ];
    const own = buildLapHistory({ laps, stints: changed, classification })!.drivers;
    expect(own.find(({ driverNumber }) => driverNumber === 1)!.stints).toEqual([
      { firstLap: 1, lastLap: 3, compound: 'medium' }
    ]);
  });

  // Japan 2024: OpenF1 has every lap 1 starting at the restart, after lap 2's start
  it('works out the start when every lap 1 was moved to a restart', () => {
    const moved = laps.map(lap =>
      lap.lapNumber === 1 ? { ...lap, startTime: LIGHTS_OUT + 1_800_000 } : lap
    );
    const own = buildLapHistory({ laps: moved, stints, classification })!;
    expect(own.startedAt).toBe(LIGHTS_OUT);
    expect(own.drivers).toEqual(history.drivers);
  });

  it('works out the start when lap 1 has none', () => {
    const noStart = laps.map(lap => (lap.lapNumber === 1 ? { ...lap, startTime: null } : lap));
    const own = buildLapHistory({ laps: noStart, stints, classification });
    expect(own?.drivers.map(({ ends }) => ends.length)).toEqual([3, 2, 1]);
  });

  it('is null while OpenF1 has no laps', () => {
    expect(buildLapHistory({ laps: [], stints, classification })).toBeNull();
  });
});
