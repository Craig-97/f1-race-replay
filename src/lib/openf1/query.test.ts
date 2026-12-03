// @vitest-environment node
import { buildQuery } from './query';

describe('buildQuery', () => {
  it('joins plain values and skips undefined ones', () => {
    expect(buildQuery({ year: 2025, session_name: 'Race', driver_number: undefined })).toBe(
      'year=2025&session_name=Race'
    );
  });

  it('repeats the key for each value in a list', () => {
    expect(buildQuery({ session_key: [9839, 9850] })).toBe('session_key=9839&session_key=9850');
  });

  it('writes comparisons the way OpenF1 reads them', () => {
    expect(buildQuery({ position: { lte: 3 } })).toBe('position%3C=3');
    expect(buildQuery({ lap_number: { gt: 1, lt: 4 } })).toBe('lap_number%3E1&lap_number%3C4');
    expect(buildQuery({ position: { gte: 2 } })).toBe('position%3E=2');
  });

  it('sends dates as ISO strings and escapes values', () => {
    expect(buildQuery({ date: { gt: new Date('2025-12-07T13:03:27.000Z') } })).toBe(
      'date%3E2025-12-07T13%3A03%3A27.000Z'
    );
    expect(buildQuery({ location: 'São Paulo', is_cancelled: false })).toBe(
      'location=S%C3%A3o%20Paulo&is_cancelled=false'
    );
  });
});
