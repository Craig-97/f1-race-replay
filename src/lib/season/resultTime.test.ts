import {
  byPreviousPosition,
  formatResultGap,
  formatLapGap,
  formatLapTime,
  formatPoints,
  formatRaceTime,
  formatSector,
  formatTyreAge,
  resultTime,
  standingChange,
  placesGained
} from './resultTime';
import { ClassificationRow } from './types';

describe('formatTyreAge', () => {
  it.each([
    [0, 'New'],
    [1, '1 lap'],
    [12, '12 laps']
  ])('shows %i as "%s"', (laps, label) => {
    expect(formatTyreAge(laps)).toBe(label);
  });
});

const row = (overrides: Partial<ClassificationRow>): ClassificationRow => ({
  position: 2,
  driverNumber: 4,
  code: 'NOR',
  name: 'Lando Norris',
  surname: 'Norris',
  team: 'McLaren',
  teamColour: '#F47600',
  laps: 58,
  points: 18,
  status: 'finished',
  duration: null,
  gapToLeader: 12.594,
  grid: null,
  photo: null,
  ...overrides
});

describe('formatRaceTime', () => {
  it('writes hours, minutes, seconds and milliseconds', () => {
    expect(formatRaceTime(5167.469)).toBe('1:26:07.469');
    expect(formatRaceTime(3600)).toBe('1:00:00.000');
  });

  it('carries rounding into the seconds', () => {
    expect(formatRaceTime(59.9996)).toBe('0:01:00.000');
  });
});

describe('formatLapTime', () => {
  it('writes minutes, seconds and milliseconds', () => {
    expect(formatLapTime(86.725)).toBe('1:26.725');
    expect(formatLapTime(65.04)).toBe('1:05.040');
  });

  it('leaves out the minutes under a minute', () => {
    expect(formatLapTime(58.1)).toBe('58.100');
  });

  it('carries rounding into the minutes', () => {
    expect(formatLapTime(119.9996)).toBe('2:00.000');
  });
});

describe('formatSector', () => {
  it('writes seconds to the millisecond', () => {
    expect(formatSector(18.085)).toBe('18.085');
    expect(formatSector(32.6)).toBe('32.600');
    expect(formatSector(9.05)).toBe('9.050');
  });
});

describe('formatLapGap', () => {
  it('writes a plus and three decimals, with no unit', () => {
    expect(formatLapGap(0.412)).toBe('+0.412');
    expect(formatLapGap(-0.412)).toBe('−0.412');
    expect(formatLapGap(12.3)).toBe('+12.300');
  });
});

describe('formatPoints', () => {
  it('writes whole points without decimals and a half point with one', () => {
    expect(formatPoints(25)).toBe('25');
    expect(formatPoints(0)).toBe('0');
    expect(formatPoints(0.5)).toBe('0.5');
    expect(formatPoints(12.5)).toBe('12.5');
  });
});

describe('standingChange', () => {
  it('counts places gained and lost', () => {
    expect(standingChange({ position: 12, previousPosition: 16 })).toEqual({
      kind: 'up',
      places: 4
    });
    expect(standingChange({ position: 19, previousPosition: 18 })).toEqual({
      kind: 'down',
      places: 1
    });
  });

  it('marks no change, and a missing position after, as the same', () => {
    expect(standingChange({ position: 3, previousPosition: 3 })).toEqual({
      kind: 'same',
      places: 0
    });
    expect(standingChange({ position: null, previousPosition: 3 })).toEqual({
      kind: 'same',
      places: 0
    });
  });

  it('marks a standing with nothing before it as new', () => {
    expect(standingChange({ position: 20, previousPosition: null })).toEqual({
      kind: 'new',
      places: 0
    });
  });
});

describe('formatResultGap', () => {
  it('writes seconds with three decimals', () => {
    expect(formatResultGap(12.594)).toBe('+12.594s');
    expect(formatResultGap(0.7)).toBe('+0.700s');
  });

  it('writes laps down', () => {
    expect(formatResultGap({ laps: 1 })).toBe('+1 Lap');
    expect(formatResultGap({ laps: 2 })).toBe('+2 Laps');
  });
});

describe('resultTime', () => {
  it('gives the winner the race time', () => {
    expect(resultTime(row({ position: 1, duration: 5167.469, gapToLeader: null }))).toBe(
      '1:26:07.469'
    );
  });

  it('gives the others their gap, in seconds or laps', () => {
    expect(resultTime(row({}))).toBe('+12.594s');
    expect(resultTime(row({ gapToLeader: { laps: 1 } }))).toBe('+1 Lap');
  });

  it.each([
    ['dnf', 'DNF'],
    ['dns', 'DNS'],
    ['dsq', 'DSQ']
  ] as const)('labels %s', (status, label) => {
    expect(resultTime(row({ status, position: null, gapToLeader: null }))).toBe(label);
  });

  it('shows a dash when OpenF1 has no figure', () => {
    expect(resultTime(row({ gapToLeader: null }))).toBe('—');
  });
});

describe('byPreviousPosition', () => {
  it('orders by the place before the weekend, those without one last and as they came', () => {
    const rows = [
      { id: 'a', previousPosition: 2 },
      { id: 'b', previousPosition: null },
      { id: 'c', previousPosition: 1 },
      { id: 'd', previousPosition: null }
    ];
    expect(rows.toSorted(byPreviousPosition).map(row => row.id)).toEqual(['c', 'a', 'b', 'd']);
  });
});

describe('placesGained', () => {
  it.each([
    { grid: 8, position: 3, gained: 5 },
    // OpenF1 places many cars that retired
    { grid: 8, position: 15, status: 'dnf' as const, gained: null },
    { grid: 2, position: 6, gained: -4 },
    { grid: null, position: 6, gained: null },
    { grid: 4, position: null, gained: null }
  ])(
    'is $gained from grid $grid to $position',
    ({ gained, status = 'finished' as const, ...row }) => {
      expect(placesGained({ ...row, status })).toBe(gained);
    }
  );
});
