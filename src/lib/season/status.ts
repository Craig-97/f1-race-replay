import { Race, RaceStatus } from './types';

/* How long after `date_end` a race with a P1 result counts as finished */
export const FINISHED_AFTER_MS = 30 * 60 * 1000;

/*
 * How long after `date_end` a pending race (no result yet) is still expected to finish soon
 * (`isSettling`). Not how long a finished race's result may change: that's
 * `RESULT_FINAL_AFTER_MS`.
 */
export const SETTLING_MS = 24 * 60 * 60 * 1000;

/*
 * How long after `date_end` a finished race's result may still change (a penalty or
 * disqualification) and OpenF1 may still be filling in its data
 */
export const RESULT_FINAL_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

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

/* How long before a session starts it counts as settling: as long as an `hours` entry is fresh */
const SETTLING_LEAD_MS = 60 * 60 * 1000;

/*
 * A race or session that is running or waiting to count as finished, for up to a day after
 * `date_end`: data that holds it is cached for minutes so it moves to finished soon after it can.
 * Past a day, one OpenF1 still has no result for isn't worth rechecking every minute.
 *
 * Judged by the clock, not by `pending`: a copy made before the start still says `upcoming` while
 * it runs. And from an hour before, or a copy made just then would be kept for most of the session.
 */
export const isSettling = (
  { status, startsAt, endsAt }: Pick<Race, 'status' | 'startsAt' | 'endsAt'>,
  now: number
) =>
  status !== 'finished' &&
  status !== 'cancelled' &&
  now >= Date.parse(startsAt) - SETTLING_LEAD_MS &&
  now < Date.parse(endsAt) + SETTLING_MS;

/*
 * Whether a race that ended at `endsAt` (ISO) may still have its result changed at `now`: data
 * that holds the classification is cached for hours until then, not for good
 */
export const resultMayChange = (endsAt: string, now: number) =>
  now < Date.parse(endsAt) + RESULT_FINAL_AFTER_MS;

/*
 * Whether a weekend's sprint has its result, or there is nothing to wait for: no sprint, or one
 * that was cancelled
 */
export const sprintIsDone = ({ sprint }: Pick<Race, 'sprint'>) =>
  !sprint || sprint.status === 'finished' || sprint.status === 'cancelled';

/*
 * Whether no race of a season can change any more at `now`: at least one race was run, and each
 * is cancelled or finished with a result past `resultMayChange`, its sprint too. Such a season is kept for good,
 * and the seasons script commits it as data.
 */
export const seasonIsFinal = (races: Race[], now: number) =>
  races.some(race => race.status === 'finished') &&
  races.every(
    race =>
      race.status === 'cancelled' ||
      (race.status === 'finished' && sprintIsDone(race) && !resultMayChange(race.endsAt, now))
  );

// The `hours` cache profile's expiry: the oldest a cached copy of a result can be when it's
// served. Keep in step with the `hours` cacheLife profile if next.config.ts ever overrides it.
const HOURS_PROFILE_EXPIRE_MS = 24 * 60 * 60 * 1000;

/*
 * `resultMayChange` for data built from another cached entry that holds the result (the race
 * result, the season): that copy may be up to a day old, so this waits a day longer, until the
 * copy it reads was itself made after the result became final
 */
export const cachedResultMayChange = (endsAt: string, now: number) =>
  resultMayChange(endsAt, now - HOURS_PROFILE_EXPIRE_MS);
