import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { getLaps, getStints, measureOpenF1Usage } from '~/lib/openf1';
import { cachedResultMayChange, FastestLapRow } from '~/lib/season';
import { buildFastestLaps } from './buildFastestLaps';
import { getRaceResult } from './raceResult';
import { rethrowFresh } from './rethrowFresh';

/*
 * Every classified driver's quickest lap of a finished race. Two OpenF1 requests (laps and stints)
 * plus the cached classification. Kept for good once there are timed laps and the cached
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

  const [laps, stints, classification] = await measureOpenF1Usage(
    () =>
      Promise.all([
        getLaps({ sessionKey }),
        getStints({ sessionKey }),
        // A new error, so this entry isn't stored holding the nested one (`rethrowFresh`)
        getRaceResult({ sessionKey, endsAt }).catch(error =>
          rethrowFresh(`Fastest laps ${sessionKey}: race result`, error)
        )
      ]),
    { scope: 'fastest-laps', key: sessionKey }
  );
  const rows = buildFastestLaps({ laps, stints, classification });
  const timed = rows.some(row => row.time !== null);
  if (timed && !cachedResultMayChange(endsAt, Date.now())) cacheLife('max');
  else cacheLife('hours');
  return rows;
};
