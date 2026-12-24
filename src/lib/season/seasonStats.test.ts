import { bestFinish, championshipSeries, driverByCode } from './seasonStats';
import { sampleSeason } from '~/test/seasonStats';

describe('championshipSeries', () => {
  it('starts every line at 0 and dashes the second of a team', () => {
    const { drivers, teams } = championshipSeries(sampleSeason);
    expect(drivers.map(({ id, dashed, values }) => ({ id, dashed, values }))).toEqual([
      { id: 'VER', dashed: false, values: [0, 25, 33] },
      { id: 'HAD', dashed: true, values: [0, null, 25] }
    ]);
    expect(teams[0]).toMatchObject({ id: 'Red Bull Racing', dashed: false, values: [0, 25, 58] });
  });
});

describe('bestFinish', () => {
  const finished = (position: number) => ({
    position,
    status: 'finished' as const,
    grid: 1,
    points: 0
  });

  it('counts the best place among finished races only', () => {
    expect(
      bestFinish([finished(3), null, finished(3), { ...finished(2), status: 'dnf' }, finished(9)])
    ).toEqual({ place: 3, times: 2 });
  });

  it('is null without a finish', () => {
    expect(bestFinish([null])).toBeNull();
  });
});

it('finds a driver by code in any case', () => {
  expect(driverByCode(sampleSeason, 'had')?.name).toBe('Isack Hadjar');
  expect(driverByCode(sampleSeason, 'xxx')).toBeUndefined();
});
