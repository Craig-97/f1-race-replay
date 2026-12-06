// @vitest-environment node
import { FINISHED_AFTER_MS, isSettling, raceStatus, SETTLING_MS } from './status';
import { Race } from './types';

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

  it('stays pending at date_end and until 30 minutes after it', () => {
    expect(raceStatus(race, endTime)).toBe('pending');
    expect(raceStatus(race, endTime + FINISHED_AFTER_MS - 1)).toBe('pending');
  });

  it('is finished from date_end + 30 min when there is a P1 result', () => {
    expect(raceStatus(race, endTime + FINISHED_AFTER_MS)).toBe('finished');
  });

  it('stays pending after date_end + 30 min without a P1 result', () => {
    expect(raceStatus({ ...race, hasWinner: false }, endTime + FINISHED_AFTER_MS)).toBe('pending');
    expect(raceStatus({ ...race, hasWinner: false }, endTime + 30 * FINISHED_AFTER_MS)).toBe(
      'pending'
    );
  });
});

describe('isSettling', () => {
  const endsAt = '2026-12-06T15:00:00.000Z';
  const endTime = Date.parse(endsAt);
  const race = (status: Race['status']) => ({ status, endsAt }) as Race;

  it('is true for a pending race until a day after date_end', () => {
    expect(isSettling(race('pending'), endTime - 1)).toBe(true);
    expect(isSettling(race('pending'), endTime + SETTLING_MS - 1)).toBe(true);
    expect(isSettling(race('pending'), endTime + SETTLING_MS)).toBe(false);
  });

  it('is false for a race that is upcoming, finished or cancelled', () => {
    expect(isSettling(race('upcoming'), endTime)).toBe(false);
    expect(isSettling(race('finished'), endTime)).toBe(false);
    expect(isSettling(race('cancelled'), endTime)).toBe(false);
  });
});
