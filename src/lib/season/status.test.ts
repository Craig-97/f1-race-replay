// @vitest-environment node
import {
  cachedResultMayChange,
  FINISHED_AFTER_MS,
  isSettling,
  raceStatus,
  RESULT_FINAL_AFTER_MS,
  resultMayChange,
  seasonIsFinal,
  SETTLING_MS
} from './status';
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
  const startsAt = '2026-12-06T13:00:00.000Z';
  const endsAt = '2026-12-06T15:00:00.000Z';
  const endTime = Date.parse(endsAt);
  const race = (status: Race['status']) => ({ status, startsAt, endsAt }) as Race;

  it('is true for a pending race until a day after date_end', () => {
    expect(isSettling(race('pending'), endTime - 1)).toBe(true);
    expect(isSettling(race('pending'), endTime + SETTLING_MS - 1)).toBe(true);
    expect(isSettling(race('pending'), endTime + SETTLING_MS)).toBe(false);
  });

  it('is true from an hour before the start, even in a copy that still says upcoming', () => {
    const lead = Date.parse(startsAt) - 60 * 60 * 1000;
    expect(isSettling(race('upcoming'), lead - 1)).toBe(false);
    expect(isSettling(race('upcoming'), lead)).toBe(true);
    expect(isSettling(race('upcoming'), endTime)).toBe(true);
  });

  it('is false for a race that is finished or cancelled', () => {
    expect(isSettling(race('finished'), endTime)).toBe(false);
    expect(isSettling(race('cancelled'), endTime)).toBe(false);
  });
});

describe('resultMayChange', () => {
  const endsAt = '2026-12-06T15:00:00Z';
  const end = Date.parse(endsAt);

  it('is true from the race until 3 days after it ends', () => {
    expect(RESULT_FINAL_AFTER_MS).toBe(3 * 24 * 60 * 60 * 1000);
    expect(resultMayChange(endsAt, end - 60_000)).toBe(true);
    expect(resultMayChange(endsAt, end)).toBe(true);
    expect(resultMayChange(endsAt, end + RESULT_FINAL_AFTER_MS - 1)).toBe(true);
  });

  it('is false from exactly 3 days after the race ends', () => {
    expect(resultMayChange(endsAt, end + RESULT_FINAL_AFTER_MS)).toBe(false);
    expect(resultMayChange(endsAt, end + RESULT_FINAL_AFTER_MS + 60_000)).toBe(false);
  });
});

describe('cachedResultMayChange', () => {
  const endsAt = '2026-12-06T15:00:00Z';
  const end = Date.parse(endsAt);
  const day = 24 * 60 * 60 * 1000;

  it('waits a day longer than resultMayChange, for a cached copy to be made after the cutoff', () => {
    expect(cachedResultMayChange(endsAt, end + RESULT_FINAL_AFTER_MS)).toBe(true);
    expect(cachedResultMayChange(endsAt, end + RESULT_FINAL_AFTER_MS + day - 1)).toBe(true);
    expect(cachedResultMayChange(endsAt, end + RESULT_FINAL_AFTER_MS + day)).toBe(false);
  });
});

describe('seasonIsFinal', () => {
  const race = (status: Race['status'], endsAt: string) => ({ status, endsAt }) as Race;
  const lastEnd = '2025-12-07T15:00:00Z';
  const afterFinal = Date.parse(lastEnd) + RESULT_FINAL_AFTER_MS;
  const season = [race('finished', '2025-11-30T18:00:00Z'), race('finished', lastEnd)];

  it('is final once every race is finished with a final result or cancelled', () => {
    expect(seasonIsFinal(season, afterFinal)).toBe(true);
    expect(seasonIsFinal([...season, race('cancelled', '2025-04-20T15:00:00Z')], afterFinal)).toBe(
      true
    );
  });

  it('is not final while the last result may still change', () => {
    expect(seasonIsFinal(season, afterFinal - 1)).toBe(false);
  });

  it('is not final with a race pending or upcoming, or with no races', () => {
    expect(seasonIsFinal([...season, race('pending', lastEnd)], afterFinal)).toBe(false);
    expect(seasonIsFinal([...season, race('upcoming', lastEnd)], afterFinal)).toBe(false);
    expect(seasonIsFinal([], afterFinal)).toBe(false);
  });

  it('waits for a sprint with no result yet', () => {
    const weekend = (sprint: Race['status']) =>
      ({ ...race('finished', lastEnd), sprint: { status: sprint } }) as Race;
    expect(seasonIsFinal([weekend('pending')], afterFinal)).toBe(false);
    expect(seasonIsFinal([weekend('finished')], afterFinal)).toBe(true);
    expect(seasonIsFinal([weekend('cancelled')], afterFinal)).toBe(true);
  });

  it('is not final with only cancelled races, none run', () => {
    expect(seasonIsFinal([race('cancelled', lastEnd)], afterFinal)).toBe(false);
  });
});
