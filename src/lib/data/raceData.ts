import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import {
  Driver,
  getDrivers,
  getLaps,
  getSessionResults,
  getStints,
  Lap,
  measureOpenF1Usage,
  SessionResult,
  Stint
} from '~/lib/openf1';

/*
 * A race's raw drivers, laps, stints and results, shared by the timeline build, the race result and
 * the fastest laps so a build (or a cold race) asks OpenF1 for each once. One request each.
 *
 * `final` is `!resultMayChange(endsAt, now)` at the caller. It is part of the cache key, so an
 * entry read by a caller that counts the result as final was itself fetched after it became final:
 * a copy from before can't end up in a caller's entry kept for good. Final entries are kept for
 * `days`, not for good: an empty or incomplete answer (no laps, a missing tyre) must not be pinned,
 * so a caller that rechecks it (fastest laps without timed laps, a result without P1, an
 * unavailable replay, which is rechecked weekly) sees OpenF1's fixes within a day of its next
 * check. Others are kept for 5 minutes (expiring within the hour), so a settling race that is
 * rechecked every few minutes sees fresh data. Kept in the shared remote cache, like the entries
 * that read them. Callers inside a cached function wrap failures with `rethrowFresh`.
 *
 * Each getter is its own measured fill, with its own retry budget and deadline, so when the
 * timeline's fill fails during an OpenF1 outage they aren't cancelled with it: a cold replay can
 * send up to 4 requests and 12 retries more than one fill would. Accepted: it's bounded, and each
 * getter's answer is shared with the race result and fastest laps, which would fetch it anyway.
 */
interface RaceDataOptions {
  sessionKey: number;
  final: boolean;
}

// Kept for 5 minutes while the result may change; expires within the hour
const SETTLING = { stale: 300, revalidate: 300, expire: 3600 };

export const getRaceDrivers = async ({ sessionKey, final }: RaceDataOptions): Promise<Driver[]> => {
  'use cache: remote';
  if (final) cacheLife('days');
  else cacheLife(SETTLING);
  cacheTag(`race-${sessionKey}`);
  return measureOpenF1Usage(() => getDrivers({ sessionKey }), {
    scope: 'race-drivers',
    key: sessionKey
  });
};

export const getRaceLaps = async ({ sessionKey, final }: RaceDataOptions): Promise<Lap[]> => {
  'use cache: remote';
  if (final) cacheLife('days');
  else cacheLife(SETTLING);
  cacheTag(`race-${sessionKey}`);
  return measureOpenF1Usage(() => getLaps({ sessionKey }), { scope: 'race-laps', key: sessionKey });
};

export const getRaceStints = async ({ sessionKey, final }: RaceDataOptions): Promise<Stint[]> => {
  'use cache: remote';
  if (final) cacheLife('days');
  else cacheLife(SETTLING);
  cacheTag(`race-${sessionKey}`);
  return measureOpenF1Usage(() => getStints({ sessionKey }), {
    scope: 'race-stints',
    key: sessionKey
  });
};

/* Every row of the race's session_result (the classification), not just P1 */
export const getRaceResultRows = async ({
  sessionKey,
  final
}: RaceDataOptions): Promise<SessionResult[]> => {
  'use cache: remote';
  if (final) cacheLife('days');
  else cacheLife(SETTLING);
  cacheTag(`race-${sessionKey}`);
  return measureOpenF1Usage(() => getSessionResults({ sessionKey }), {
    scope: 'race-results',
    key: sessionKey
  });
};
