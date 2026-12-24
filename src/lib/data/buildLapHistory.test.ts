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

  it('is null while OpenF1 has no laps', () => {
    expect(buildLapHistory({ laps: [], stints, classification })).toBeNull();
  });
});
