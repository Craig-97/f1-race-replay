import { gapByLap, gapDomain, lapTimes, paceDomain } from './comparison';
import { buildLapChart } from './lapChart';
import { DriverLapHistory, LapHistory } from './types';
import { buildTyreHistory } from './tyreHistory';
import { makeRow } from '~/test/races';

const history = (driverNumber: number, ends: number[]): DriverLapHistory => ({
  driverNumber,
  ends,
  times: ends.map((end, lap) => end - (ends[lap - 1] ?? 0)),
  stints: [{ firstLap: 1, lastLap: ends.length, compound: 'hard' }]
});

/*
 * Three laps: 1 wins from P2, 2 (its teammate) is lapped after a slow second lap, 3 leads from
 * pole and retires after lap 1, 4 starts from the pit lane, 5 never completes a lap
 */
const classification = [
  makeRow({ position: 1, driverNumber: 1, grid: 2 }),
  makeRow({ position: 2, driverNumber: 4, grid: null, team: 'Haas' }),
  makeRow({ position: 3, driverNumber: 2, grid: 4, code: 'HAD' }),
  makeRow({ position: null, driverNumber: 3, grid: 1, status: 'dnf', team: 'Alpine' }),
  makeRow({ position: null, driverNumber: 5, grid: 3, status: 'dnf', team: 'Audi' })
];
const laps: LapHistory = {
  startedAt: 0,
  totalLaps: 3,
  drivers: [
    history(1, [100_000, 190_000, 280_000]),
    history(4, [104_000, 200_000, 300_000]),
    history(2, [102_000, 290_000]),
    history(3, [99_000])
  ]
};

describe('buildLapChart', () => {
  const chart = buildLapChart({ laps, classification });
  const places = (driverNumber: number) =>
    chart.find(driver => driver.driverNumber === driverNumber)?.places;

  it('goes from the grid to the place at the end of each lap', () => {
    expect(places(1)).toEqual([2, 2, 1, 1]);
    expect(places(2)).toEqual([4, 3, 3, 3]);
  });

  it('ends the line of a car that retired at its last lap', () => {
    expect(places(3)).toEqual([1, 1, null, null]);
  });

  it('keeps a lapped finisher to the flag, behind those on the lead lap', () => {
    expect(places(2)!.at(-1)).toBe(3);
  });

  it('puts a pit-lane start behind the grid, and keeps a car out on lap 1 to its grid place', () => {
    expect(places(4)).toEqual([5, 4, 2, 2]);
    expect(places(5)).toEqual([3, null, null, null]);
  });

  it('starts from lap 1 when OpenF1 has no grid at all', () => {
    const noGrid = classification.map(row => ({ ...row, grid: null }));
    const [winner] = buildLapChart({ laps, classification: noGrid });
    expect(winner.places).toEqual([null, 2, 1, 1]);
  });

  it("dashes a team's higher car number", () => {
    expect(chart.filter(driver => driver.dashed).map(driver => driver.driverNumber)).toEqual([2]);
  });
});

describe('buildTyreHistory', () => {
  it('has a row for everyone, without stints for a car that did no laps', () => {
    const rows = buildTyreHistory({ laps, classification });
    expect(rows).toHaveLength(5);
    expect(rows[0].stints).toEqual([{ firstLap: 1, lastLap: 3, compound: 'hard', laps: 3 }]);
    expect(rows[4].stints).toEqual([]);
  });
});

describe('comparing two drivers', () => {
  const [first, , second] = laps.drivers;

  it('has the gap at each lap both completed, positive when the first is ahead', () => {
    expect(gapByLap([first, second], 3)).toEqual([2, 100, null]);
    expect(gapByLap([second, first], 3)).toEqual([-2, -100, null]);
  });

  it('has a lap time in seconds for every lap of the race', () => {
    expect(lapTimes(second, 3)).toEqual([102, 188, null]);
    expect(lapTimes({ ...second, times: [null, 90_500] }, 3)).toEqual([null, 90.5, null]);
  });

  it('keeps slow laps from squashing the racing ones', () => {
    const { min, max } = paceDomain([90, 91, 90.5, null, 120, 90.2]);
    expect(min).toBeGreaterThan(88);
    expect(max).toBeLessThan(100);
    expect(paceDomain([null])).toEqual({ min: 0, max: 1 });
  });

  it('always has level in the range of the gap', () => {
    expect(gapDomain([5, 8, null]).min).toBeLessThan(0);
    expect(gapDomain([]).max).toBeGreaterThan(0);
  });
});
