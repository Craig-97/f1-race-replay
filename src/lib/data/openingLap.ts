import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { openingLapExcerpt, ReplayTimeline } from '~/lib/replay';
import { getReplayTimeline } from './replay';

/*
 * The race's opening lap for the landing page's preview (`openingLapExcerpt`), or null when the
 * race has no replay. An excerpt is kept for good, unless its timeline was built without pit stops
 * or weather (`partial`): then for hours, like the timeline, so a lap-1 pit stop isn't lost for
 * good. A missing or failed timeline is kept for an hour, not the inner lookups' minutes, so `/` doesn't retry a full build on every regeneration
 * while OpenF1 is busy (it refreshes hourly anyway).
 */
export const getOpeningLap = async (sessionKey: number): Promise<ReplayTimeline | null> => {
  'use cache';
  cacheTag(`replay-${sessionKey}`);

  const result = await getReplayTimeline(sessionKey);
  if (!result.ok) {
    cacheLife('hours');
    return null;
  }
  if (result.partial) cacheLife('hours');
  else cacheLife('max');
  return openingLapExcerpt(result.timeline);
};
