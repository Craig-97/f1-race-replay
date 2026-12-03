import { formatGap, formatRaceTime, resultTime } from './resultTime';
import { ClassificationRow } from './types';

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

describe('formatGap', () => {
  it('writes seconds with three decimals', () => {
    expect(formatGap(12.594)).toBe('+12.594s');
    expect(formatGap(0.7)).toBe('+0.700s');
  });

  it('writes laps down', () => {
    expect(formatGap({ laps: 1 })).toBe('+1 Lap');
    expect(formatGap({ laps: 2 })).toBe('+2 Laps');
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
