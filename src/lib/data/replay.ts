import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { measureOpenF1Usage } from '~/lib/openf1';
import { NotReplayableError, ReplayTimeline } from '~/lib/replay';
import { assembleTimeline } from './assembleTimeline';
import { getRaceBySessionKey } from './season';

// For this long after a race, OpenF1 may still be filling in location data, tyres and weather, so
// every car must have location and tyres before the replay is built, and a replay with
// approximate positions or no weather is rebuilt hourly in case better data arrives. After it,
// whatever there is is kept: gaps follow the lap timing
const SETTLING_MS = 3 * 24 * 60 * 60 * 1000;

/* Approximate positions or no weather: worth rebuilding while OpenF1 may still fill them in */
const isIncomplete = (timeline: ReplayTimeline) =>
  timeline.positionQuality === 'approximate' || timeline.weather.length === 0;

/*
 * A race's timeline, built once and kept for good, except one with approximate positions or no
 * weather while the race is settling: that's kept for hours, so a later visit rebuilds it from any better data
 * OpenF1 has by then. Data too incomplete to replay is an answer too, kept for a few minutes (it
 * may still be filling in); anything else (OpenF1 failing or rate-limiting, a build too slow for
 * the cache) throws and caches nothing.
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

  const settling = Date.now() - sessionEnd < SETTLING_MS;
  return measureOpenF1Usage(
    async (): Promise<ReplayResult> => {
      try {
        const timeline = await assembleTimeline({ sessionKey, sessionStart, circuitKey, settling });
        if (settling && isIncomplete(timeline)) cacheLife('hours');
        else cacheLife('max');
        return { ok: true, timeline };
      } catch (error) {
        // Checked here: errors thrown out of a cache scope lose their class
        if (!(error instanceof NotReplayableError)) throw error;
        cacheLife('minutes');
        return { ok: false, reason: 'unavailable' };
      }
    },
    {
      scope: 'timeline',
      key: sessionKey,
      outcome: result => {
        if (!result.ok) return result.reason;
        return settling && isIncomplete(result.timeline) ? 'built-incomplete' : 'built';
      }
    }
  );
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
 * A race's replay timeline, or why there isn't one. Not cached itself, so the route's lifetime
 * is the shortest of the two lookups: `max` for a built timeline (`hours` for one with approximate
 * positions or no weather while the race is settling), `minutes` (rechecked after a minute) for a key we don't know, a race that isn't finished or data that's incomplete.
 */
export const getReplayTimeline = async (sessionKey: number): Promise<ReplayResult> => {
  try {
    // A season lookup can fail like a build (OpenF1 busy, cold seasons too slow for the cache)
    const race = await getRaceBySessionKey(sessionKey);
    if (!race) return { ok: false, reason: 'not-found' };
    if (race.status !== 'finished') return { ok: false, reason: 'not-finished' };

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
