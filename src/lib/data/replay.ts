import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { measureOpenF1Usage } from '~/lib/openf1';
import { NotReplayableError, ReplayTimeline } from '~/lib/replay';
import { isQualifying, QualifyingKind, resultMayChange } from '~/lib/season';
import { assembleQualifying } from './assembleQualifying';
import { assembleTimeline } from './assembleTimeline';
import { getCommittedReplay } from './committedRaces';
import { getReplaySession } from './season';

/*
 * How long each lifetime the timeline uses stays fresh (Next's default `cacheLife` profiles'
 * `revalidate`, in seconds). Past it, the entry is still served, and rebuilt in the background.
 */
export const TIMELINE_REVALIDATE_S = {
  minutes: 60,
  hours: 60 * 60,
  weeks: 60 * 60 * 24 * 7,
  max: 60 * 60 * 24 * 30
} as const;

type TimelineLife = keyof typeof TIMELINE_REVALIDATE_S;

/* How much earlier than Next's own staleness `staleAt` is (see `staleAfter`) */
const STALE_MARGIN_MS = 1000;

/*
 * A race's or qualifying session's timeline. Until its result is final (`resultMayChange`: 3 days
 * after it), the result may still change and OpenF1 may still fill in positions and weather: every
 * car must have location and tyres before it is built, and a built timeline is kept for hours, so a
 * later visit rebuilds it. After that, whatever there is is kept for the longest lifetime (`max`; gaps
 * follow the lap timing): read 30 days after it was built, it is served and rebuilt in the
 * background. A timeline built without weather, pit stops, radio or overtakes because their request failed is
 * kept for hours too, at any age, so it is rebuilt with them soon. Data too incomplete to replay
 * is an answer too, kept for a few minutes while the result may change (OpenF1 may still be
 * filling it in) and for weeks after, so an old race with data missing for good isn't rebuilt on
 * every visit or by the daily cron. Anything else (OpenF1 failing or rate-limiting, a build too
 * slow for the cache) throws and caches nothing.
 * Kept in the shared remote cache, so a new instance (and a deploy, if the cache keeps entries
 * across deployments) reads it instead of building it again. A timeline is 0.5-0.7 MB, inside
 * the Runtime Cache's 2 MB item limit.
 * `qualifying` is left out for a race, so races' entries keep the key they were cached under.
 */
const buildTimeline = async ({
  sessionKey,
  qualifying,
  sessionStart,
  endsAt,
  circuitKey,
  gmtOffset
}: {
  sessionKey: number;
  qualifying?: QualifyingKind;
  sessionStart: number;
  /* ISO */
  endsAt: string;
  circuitKey: number;
  gmtOffset: string;
}): Promise<ReplayResult> => {
  'use cache: remote';
  cacheTag(`replay-${sessionKey}`);

  const now = Date.now();
  const settling = resultMayChange(endsAt, now);
  let partial = false;
  // When the entry goes stale. Next times it from a moment before `now`, so this takes off a
  // margin to land a little before Next counts it stale: the cron then errs towards waiting
  const staleAfter = (life: TimelineLife) =>
    now + TIMELINE_REVALIDATE_S[life] * 1000 - STALE_MARGIN_MS;
  return measureOpenF1Usage(
    async (): Promise<ReplayResult> => {
      try {
        const session = { sessionKey, circuitKey, gmtOffset, settling };
        const built = qualifying
          ? await assembleQualifying({
              ...session,
              sprint: qualifying === 'sprint-qualifying',
              year: new Date(sessionStart).getUTCFullYear()
            })
          : await assembleTimeline({ ...session, sessionStart });
        partial = built.missing.length > 0;
        const { timeline } = built;
        if (settling || partial) {
          cacheLife('hours');
          return { ok: true, timeline, partial, builtAt: now, staleAt: staleAfter('hours') };
        }
        cacheLife('max');
        return { ok: true, timeline, partial, builtAt: now, staleAt: staleAfter('max') };
      } catch (error) {
        // Checked here: errors thrown out of a cache scope lose their class
        if (!(error instanceof NotReplayableError)) throw error;
        // OpenF1 may still fill it in while the result may change. Past that, rechecked weekly
        // (`weeks`), not by every daily cron run. The shared race data it reads refreshes daily
        // but may be served stale while it does (`raceData`), so a gap OpenF1 fills is seen
        // within a week or two
        if (settling) {
          cacheLife('minutes');
          return {
            ok: false,
            reason: 'unavailable',
            builtAt: now,
            staleAt: staleAfter('minutes')
          };
        }
        cacheLife('weeks');
        return { ok: false, reason: 'unavailable', builtAt: now, staleAt: staleAfter('weeks') };
      }
    },
    {
      scope: 'timeline',
      key: sessionKey,
      // built-settling / built-partial: kept for hours, so rebuilt while the result may change or
      // once the optional data is back
      outcome: result => {
        if (!result.ok) return result.reason;
        if (partial) return 'built-partial';
        return settling ? 'built-settling' : 'built';
      }
    }
  );
};

/*
 * On an answer from the timeline's cache entry (epoch ms): builtAt, when the entry was made, and
 * staleAt, just before it stops being fresh. A read after staleAt is served at once and rebuilt in
 * the background (`TIMELINE_REVALIDATE_S`). The cron counts such a read as a build and waits its
 * usual gap before the next race. builtAt tells it a race it built from one it read from the
 * cache while an earlier race's background rebuild was still sending requests. Both are optional:
 * an entry cached before they were added has neither.
 */
export type ReplayResult =
  /* partial: built without weather, pit stops, radio or overtakes because their request failed (kept for hours) */
  | { ok: true; timeline: ReplayTimeline; partial: boolean; builtAt?: number; staleAt?: number }
  /*
   * unavailable: OpenF1's data for it is incomplete (rechecked after a few minutes while the
   * result may change, weekly once it can't)
   */
  | { ok: false; reason: 'unavailable'; builtAt?: number; staleAt?: number }
  /*
   * not-found: no such race session. not-finished: the race isn't finished (see Statuses).
   * failed: OpenF1 failed or was too slow this time; nothing was cached, so try again.
   */
  | { ok: false; reason: 'not-found' | 'not-finished' | 'failed' };

/*
 * A race's, sprint's or qualifying session's replay timeline, or why there isn't one. A committed
 * one (`committedRaces`) needs no lookup, so its route is static until the next deploy. Not cached
 * itself, so for any other race the route's lifetime is the shortest of the two lookups: `max` for a built timeline (`hours` while the race is
 * settling or when it was built without weather, pit stops, radio or overtakes), `minutes` (rechecked after a
 * minute) for a key we don't know or a race that isn't finished. Incomplete data is kept for
 * `minutes` while the race is settling and `weeks` after, though the race lookup keeps the whole
 * answer to `hours` until 4 days after the race (`cachedResultMayChange`).
 */
export const getReplayTimeline = async (sessionKey: number): Promise<ReplayResult> => {
  try {
    const committed = getCommittedReplay(sessionKey);
    if (committed) return { ok: true, timeline: committed, partial: false };

    // A season lookup can fail like a build (OpenF1 busy, cold seasons too slow for the cache)
    const session = await getReplaySession(sessionKey);
    if (!session) return { ok: false, reason: 'not-found' };
    const { race, kind } = session;
    if (race.status !== 'finished') return { ok: false, reason: 'not-finished' };

    return await buildTimeline({
      sessionKey,
      ...(isQualifying(kind) ? { qualifying: kind } : {}),
      sessionStart: Date.parse(race.startsAt),
      endsAt: race.endsAt,
      circuitKey: race.circuitKey,
      gmtOffset: race.gmtOffset
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error(`Replay ${sessionKey} failed`, error);
    return { ok: false, reason: 'failed' };
  }
};
