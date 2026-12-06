import { Race, RaceStatus } from './types';

/* How long after `date_end` a race with a P1 result counts as finished */
export const FINISHED_AFTER_MS = 30 * 60 * 1000;

/* How long after `date_end` a pending race is still expected to finish soon */
export const SETTLING_MS = 24 * 60 * 60 * 1000;

interface StatusInput {
  isCancelled: boolean;
  /* Epoch ms */
  startTime: number;
  endTime: number;
  /* session_result has a P1 row */
  hasWinner: boolean;
}

/* The race's status at `now` (epoch ms) */
export const raceStatus = (race: StatusInput, now: number): RaceStatus => {
  if (race.isCancelled) return 'cancelled';
  if (now < race.startTime) return 'upcoming';
  if (now >= race.endTime + FINISHED_AFTER_MS && race.hasWinner) return 'finished';
  return 'pending';
};

/*
 * A race that is running or waiting to count as finished, for up to a day after `date_end`: data
 * that holds it is cached for minutes so the race moves to finished soon after it can. Past a
 * day, a race OpenF1 still has no result for isn't worth rechecking every minute.
 */
export const isSettling = (race: Race, now: number) =>
  race.status === 'pending' && now < Date.parse(race.endsAt) + SETTLING_MS;
