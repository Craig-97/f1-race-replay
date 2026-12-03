// @vitest-environment node
import { FINISHED_AFTER_MS, raceStatus } from './status';

describe('raceStatus', () => {
  const startTime = Date.parse('2026-12-06T13:00:00Z');
  const endTime = Date.parse('2026-12-06T15:00:00Z');
  const race = { isCancelled: false, startTime, endTime, hasWinner: true };

  it('is cancelled whatever the time', () => {
    expect(raceStatus({ ...race, isCancelled: true }, endTime + FINISHED_AFTER_MS)).toBe(
      'cancelled'
    );
  });

  it('is upcoming until date_start, then pending', () => {
    expect(raceStatus(race, startTime - 1)).toBe('upcoming');
    expect(raceStatus(race, startTime)).toBe('pending');
  });

  it('stays pending at date_end and until 3 hours after it', () => {
    expect(raceStatus(race, endTime)).toBe('pending');
    expect(raceStatus(race, endTime + FINISHED_AFTER_MS - 1)).toBe('pending');
  });

  it('is finished from date_end + 3 h when there is a P1 result', () => {
    expect(raceStatus(race, endTime + FINISHED_AFTER_MS)).toBe('finished');
  });

  it('stays pending after date_end + 3 h without a P1 result', () => {
    expect(raceStatus({ ...race, hasWinner: false }, endTime + FINISHED_AFTER_MS)).toBe('pending');
    expect(raceStatus({ ...race, hasWinner: false }, endTime + 30 * FINISHED_AFTER_MS)).toBe(
      'pending'
    );
  });
});
