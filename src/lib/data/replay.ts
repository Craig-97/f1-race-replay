import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { measureOpenF1Usage } from '~/lib/openf1';
import { NotReplayableError, ReplayTimeline } from '~/lib/replay';
import { resultMayChange } from '~/lib/season';
import { assembleTimeline } from './assembleTimeline';
import { getRaceBySessionKey } from './season';

/*
 * A race's timeline, kept for good once its result is final (`resultMayChange`: 3 days after the
 * race). Until then its result may still change and OpenF1 may still fill in positions and
 * weather: every car must have location and tyres before it is built, and a built timeline is
 * kept for hours, so a later visit rebuilds it. After that, whatever there is is kept: gaps
 * follow the lap timing. A timeline built without weather or pit stops because their request
 * failed is kept for hours too, at any age, so it is rebuilt with them soon. Data too incomplete
 * to replay is an answer too, kept for a few minutes while the result may change (OpenF1 may
 * still be filling it in) and for weeks after, so an old race with data missing for good isn't
 * rebuilt on every visit or by the daily cron. Anything else (OpenF1 failing or rate-limiting, a
 * build too slow for the cache) throws and caches nothing.
 * Kept in the shared remote cache, so a new instance (and a deploy, if the cache keeps entries
 * across deployments) reads it instead of building it again. A timeline is 0.5-0.7 MB, inside
 * the Runtime Cache's 2 MB item limit.
 */
const buildTimeline = async ({
  sessionKey,
  sessionStart,
  endsAt,
  circuitKey
}: {
  sessionKey: number;
  sessionStart: number;
  /* ISO */
  endsAt: string;
  circuitKey: number;
}): Promise<ReplayResult> => {
  'use cache: remote';
  cacheTag(`replay-${sessionKey}`);

  const settling = resultMayChange(endsAt, Date.now());
  let partial = false;
  return measureOpenF1Usage(
    async (): Promise<ReplayResult> => {
      try {
        const built = await assembleTimeline({ sessionKey, sessionStart, circuitKey, settling });
        partial = built.missing.length > 0;
        if (settling || partial) cacheLife('hours');
        else cacheLife('max');
        return { ok: true, timeline: built.timeline, partial };
      } catch (error) {
        // Checked here: errors thrown out of a cache scope lose their class
        if (!(error instanceof NotReplayableError)) throw error;
        // OpenF1 may still fill it in while the result may change. Past that, rechecked weekly
        // (`weeks`), not by every daily cron run. The shared race data it reads refreshes daily
        // but may be served stale while it does (`raceData`), so a gap OpenF1 fills is seen
        // within a week or two
        if (settling) cacheLife('minutes');
        else cacheLife('weeks');
        return { ok: false, reason: 'unavailable' };
      }
    },
    {
      scope: 'timeline',
      key: sessionKey,
      // built-settling / built-partial: kept for hours, so rebuilt while the result may change or
      // once weather and pit stops are back
      outcome: result => {
        if (!result.ok) return result.reason;
        if (partial) return 'built-partial';
        return settling ? 'built-settling' : 'built';
      }
    }
  );
};

export type ReplayResult =
  /* partial: built without weather or pit stops because their request failed (kept for hours) */
  | { ok: true; timeline: ReplayTimeline; partial: boolean }
  /*
   * not-found: no such race session. not-finished: the race isn't finished (see Statuses).
   * unavailable: OpenF1's data for it is incomplete (rechecked after a few minutes while the
   * result may change, weekly once it can't).
   * failed: OpenF1 failed or was too slow this time; nothing was cached, so try again.
   */
  | { ok: false; reason: 'not-found' | 'not-finished' | 'unavailable' | 'failed' };

/*
 * A race's replay timeline, or why there isn't one. Not cached itself, so the route's lifetime
 * is the shortest of the two lookups: `max` for a built timeline (`hours` while the race is
 * settling or when it was built without weather or pit stops), `minutes` (rechecked after a
 * minute) for a key we don't know or a race that isn't finished. Incomplete data is kept for
 * `minutes` while the race is settling and `weeks` after, though the race lookup keeps the whole
 * answer to `hours` until 4 days after the race (`cachedResultMayChange`).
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
      endsAt: race.endsAt,
      circuitKey: race.circuitKey
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error(`Replay ${sessionKey} failed`, error);
    return { ok: false, reason: 'failed' };
  }
};
