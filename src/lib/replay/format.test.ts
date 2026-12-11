// @vitest-environment node
import {
  formatGap,
  formatRaceClock,
  formatTemperature,
  formatWind,
  raceClockParts
} from './format';

describe('formatGap', () => {
  it('shows seconds to a tenth', () => {
    expect(formatGap({ seconds: 1.2 })).toBe('+1.2');
    expect(formatGap({ seconds: 0 })).toBe('+0.0');
    expect(formatGap({ seconds: 62.3 })).toBe('+62.3');
  });

  it('shows laps down', () => {
    expect(formatGap({ laps: 1 })).toBe('+1 Lap');
    expect(formatGap({ laps: 2 })).toBe('+2 Laps');
  });

  it('is empty while unknown', () => {
    expect(formatGap(null)).toBe('');
  });
});

describe('formatRaceClock', () => {
  it('shows h:mm:ss since lights out', () => {
    expect(formatRaceClock(0)).toBe('0:00:00');
    expect(formatRaceClock(2467)).toBe('0:41:07');
    expect(formatRaceClock(5025)).toBe('1:23:45');
  });

  it('counts down to lights out', () => {
    expect(formatRaceClock(-10)).toBe('Lights out in 0:10');
    expect(formatRaceClock(-1)).toBe('Lights out in 0:01');
    expect(formatRaceClock(-75)).toBe('Lights out in 1:15');
  });

  it('splits words from figures', () => {
    expect(raceClockParts(-8)).toEqual({
      words: 'Lights out in ',
      figures: '0:08',
      short: '−0:08'
    });
    expect(raceClockParts(2467)).toEqual({ words: '', figures: '0:41:07', short: '0:41:07' });
  });
});

describe('formatTemperature', () => {
  it('rounds to whole degrees with the degree sign', () => {
    expect(formatTemperature(21.6)).toBe('22°');
    expect(formatTemperature(27.4)).toBe('27°');
    expect(formatTemperature(9.5)).toBe('10°');
    expect(formatTemperature(-0.4)).toBe('0°');
  });
});

describe('formatWind', () => {
  it('shows metres per second to one decimal', () => {
    expect(formatWind(1.4)).toBe('1.4');
    expect(formatWind(0)).toBe('0.0');
    expect(formatWind(12)).toBe('12.0');
  });
});
