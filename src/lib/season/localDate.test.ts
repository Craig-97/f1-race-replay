// @vitest-environment node
import { formatLocalDate, localDate } from './localDate';

describe('localDate', () => {
  it('uses the circuit’s UTC offset', () => {
    expect(localDate(Date.parse('2025-12-07T13:00:00Z'), '04:00:00')).toBe('2025-12-07');
    // Las Vegas starts 04:00 UTC on Sunday: still Saturday night locally
    expect(localDate('2025-11-23T04:00:00.000Z', '-08:00:00')).toBe('2025-11-22');
    // Melbourne in the early morning UTC is already the same day locally
    expect(localDate('2025-03-15T23:00:00.000Z', '11:00:00')).toBe('2025-03-16');
  });

  it('formats a date for cards and headers', () => {
    expect(formatLocalDate('2025-07-06')).toBe('6 Jul');
    expect(formatLocalDate('2025-12-07', { year: true })).toBe('7 Dec 2025');
  });
});
