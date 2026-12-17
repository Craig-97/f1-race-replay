import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { cachedResultMayChange, FastestLapRow, resultMayChange } from '~/lib/season';
import { buildFastestLaps } from './buildFastestLaps';
import { getRaceLaps, getRaceStints } from './raceData';
import { getRaceResult } from './raceResult';
import { rethrowFresh } from './rethrowFresh';

/*
 * Every classified driver's quickest lap of a finished race. Two OpenF1 requests (laps and stints,
 * through the shared getters the timeline build reads too) plus the cached classification. Kept for good once there are timed laps and the cached
 * classification it read can't change any more (`cachedResultMayChange`); rechecked hourly until
 * then.
 */
export const getFastestLaps = async ({
  sessionKey,
  endsAt
}: {
  sessionKey: number;
  /* The race's end (ISO) */
  endsAt: string;
}): Promise<FastestLapRow[]> => {
  'use cache: remote';
  cacheTag(`race-${sessionKey}`);

  const now = Date.now();
  const final = !resultMayChange(endsAt, now);
  // Nested cached reads fail with a new error, so this entry isn't stored holding theirs
  // (`rethrowFresh`)
  const [laps, stints, classification] = await Promise.all([
    getRaceLaps({ sessionKey, final }).catch(error =>
      rethrowFresh(`Fastest laps ${sessionKey}: laps`, error)
    ),
    getRaceStints({ sessionKey, final }).catch(error =>
      rethrowFresh(`Fastest laps ${sessionKey}: stints`, error)
    ),
    getRaceResult({ sessionKey, endsAt }).catch(error =>
      rethrowFresh(`Fastest laps ${sessionKey}: race result`, error)
    )
  ]);
  const rows = buildFastestLaps({ laps, stints, classification });
  const timed = rows.some(row => row.time !== null);
  if (timed && !cachedResultMayChange(endsAt, now)) cacheLife('max');
  else cacheLife('hours');
  return rows;
};
