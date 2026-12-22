import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { openingLapExcerpt, ReplayTimeline } from '~/lib/replay';
import { cachedResultMayChange } from '~/lib/season';
import { getCommittedReplay } from './committedRaces';
import { getReplayTimeline } from './replay';
import { rethrowFresh } from './rethrowFresh';
import { getRaceBySessionKey } from './season';

/*
 * The opening lap cut from the race's timeline (`openingLapExcerpt`), or null when there is none.
 * Kept in the shared remote cache, so a new instance (and a deploy, if the
 * cache keeps entries across deployments) doesn't build the whole timeline again for `/`. An
 * excerpt is kept for hours while the race's result may still change (`cachedResultMayChange`:
 * the timeline it was cut from may be a day-old copy of a settling build) or when that timeline
 * was built without pit stops or weather (`partial`), so a lap-1 pit stop isn't lost for good;
 * for good otherwise. A missing or failed timeline is kept for an hour, not the inner lookups'
 * minutes, so `/` doesn't retry a full build on every regeneration while OpenF1 is busy (it
 * refreshes hourly anyway).
 */
const cutOpeningLap = async (sessionKey: number): Promise<ReplayTimeline | null> => {
  'use cache: remote';
  cacheTag(`replay-${sessionKey}`);

  const result = await getReplayTimeline(sessionKey);
  if (!result.ok) {
    cacheLife('hours');
    return null;
  }
  // Cached, and already read by `getReplayTimeline`. A new error if it fails, so this entry isn't
  // stored holding the nested one (`rethrowFresh`)
  const race = await getRaceBySessionKey(sessionKey).catch(error =>
    rethrowFresh(`Opening lap ${sessionKey}: race`, error)
  );
  const settling = !race || cachedResultMayChange(race.endsAt, Date.now());
  if (result.partial || settling) cacheLife('hours');
  else cacheLife('max');
  return openingLapExcerpt(result.timeline);
};

/*
 * The race's opening lap for the landing page's preview, or null when the race has no replay. Cut
 * straight from a committed replay, so a regenerated one shows at once; cached otherwise
 */
export const getOpeningLap = async (sessionKey: number): Promise<ReplayTimeline | null> => {
  const committed = getCommittedReplay(sessionKey);
  return committed ? openingLapExcerpt(committed) : cutOpeningLap(sessionKey);
};
