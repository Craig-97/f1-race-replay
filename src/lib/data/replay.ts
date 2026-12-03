import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { getSession } from '~/lib/openf1';
import { NotReplayableError, ReplayTimeline } from '~/lib/replay';
import { assembleTimeline } from './assembleTimeline';
import { getSeason } from './season';

/* The year of a session, or null for a key OpenF1 doesn't know */
const getSessionYear = async (sessionKey: number) => {
  'use cache';
  cacheTag(`replay-${sessionKey}`);

  const session = await getSession({ sessionKey });
  if (session) cacheLife('max');
  else cacheLife('hours');
  return session ? new Date(session.startTime).getUTCFullYear() : null;
};

// For this long after a race, OpenF1 may still be filling in location data, so every car must
// have fresh data before the replay is kept; after it, gaps follow the lap timing
const SETTLING_MS = 3 * 24 * 60 * 60 * 1000;

/*
 * A race's timeline, built once and kept for good. Data too incomplete to replay is an answer
 * too, kept for a few minutes (it may still be filling in); anything else (OpenF1 failing or
 * rate-limiting, a build too slow for the cache) throws and caches nothing.
 */
const buildTimeline = async ({
  sessionKey,
  sessionStart,
  sessionEnd,
  circuitKey
}: {
  sessionKey: number;
  sessionStart: number;
  sessionEnd: number;
  circuitKey: number;
}): Promise<ReplayResult> => {
  'use cache';
  cacheTag(`replay-${sessionKey}`);

  const requireFreshLocation = Date.now() - sessionEnd < SETTLING_MS;
  try {
    const timeline = await assembleTimeline({
      sessionKey,
      sessionStart,
      circuitKey,
      requireFreshLocation
    });
    cacheLife('max');
    return { ok: true, timeline };
  } catch (error) {
    // Checked here: errors thrown out of a cache scope lose their class
    if (!(error instanceof NotReplayableError)) throw error;
    cacheLife('minutes');
    return { ok: false, reason: 'unavailable' };
  }
};

export type ReplayResult =
  | { ok: true; timeline: ReplayTimeline }
  /*
   * not-found: no such race session. not-finished: the race isn't finished (see Statuses).
   * unavailable: OpenF1's data for it is incomplete (rechecked after a few minutes).
   * failed: OpenF1 failed or was too slow this time; nothing was cached, so try again.
   */
  | { ok: false; reason: 'not-found' | 'not-finished' | 'unavailable' | 'failed' };

/*
 * A race's replay timeline, or why there isn't one. Not cached itself: the checks use cached
 * season data, and only a timeline that passed every check is cached (for good).
 */
export const getReplayTimeline = async (sessionKey: number): Promise<ReplayResult> => {
  const year = await getSessionYear(sessionKey);
  const race =
    year === null
      ? undefined
      : (await getSeason(year)).find(candidate => candidate.sessionKey === sessionKey);
  if (!race) return { ok: false, reason: 'not-found' };
  if (race.status !== 'finished') return { ok: false, reason: 'not-finished' };

  try {
    return await buildTimeline({
      sessionKey,
      sessionStart: Date.parse(race.startsAt),
      sessionEnd: Date.parse(race.endsAt),
      circuitKey: race.circuitKey
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error(`Replay ${sessionKey} failed`, error);
    return { ok: false, reason: 'failed' };
  }
};
