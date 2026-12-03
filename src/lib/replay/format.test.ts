// @vitest-environment node
import { formatGap } from './format';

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
