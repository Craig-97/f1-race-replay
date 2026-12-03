import { RaceStatus } from './types';

/* How long after `date_end` a race with a P1 result counts as finished */
export const FINISHED_AFTER_MS = 3 * 60 * 60 * 1000;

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
