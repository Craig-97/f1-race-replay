import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { getLaps, getStints, measureOpenF1Usage } from '~/lib/openf1';
import { FastestLapRow } from '~/lib/season';
import { buildFastestLaps } from './buildFastestLaps';
import { getRaceResult } from './raceResult';

/*
 * Every classified driver's quickest lap of a finished race. Two OpenF1 requests (laps and stints)
 * plus the cached classification. Kept for good once there are timed laps; rechecked hourly
 * while OpenF1 has none yet.
 */
export const getFastestLaps = async (sessionKey: number): Promise<FastestLapRow[]> => {
  'use cache';
  cacheTag(`race-${sessionKey}`);

  const [laps, stints, classification] = await measureOpenF1Usage(
    () =>
      Promise.all([getLaps({ sessionKey }), getStints({ sessionKey }), getRaceResult(sessionKey)]),
    { scope: 'fastest-laps', key: sessionKey }
  );
  const rows = buildFastestLaps({ laps, stints, classification });
  if (rows.some(row => row.time !== null)) cacheLife('max');
  else cacheLife('hours');
  return rows;
};
