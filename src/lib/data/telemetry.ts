import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { getCarData, measureOpenF1Usage } from '~/lib/openf1';
import { LapTelemetry, resultMayChange } from '~/lib/season';
import { buildTelemetry, quickestLap } from './buildTelemetry';
import { getRaceLaps } from './raceData';
import { rethrowFresh } from './rethrowFresh';
import { getRaceBySessionKey } from './season';

/* Samples either side of the lap, so its start and end fall between two */
const MARGIN_MS = 1000;

/*
 * A driver's quickest race lap, or null when OpenF1 has no timed lap or telemetry for them. One
 * request (about 350 rows) beside the race's shared laps. Kept for good once the result is final
 * and there is some; a missing one is asked for again within weeks.
 */
const fetchTelemetry = async ({
  sessionKey,
  driverNumber,
  endsAt
}: {
  sessionKey: number;
  driverNumber: number;
  endsAt: string;
}): Promise<LapTelemetry | null> => {
  'use cache: remote';
  cacheTag(`race-${sessionKey}`);

  const final = !resultMayChange(endsAt, Date.now());
  const laps = await getRaceLaps({ sessionKey, final }).catch(error =>
    rethrowFresh(`Telemetry ${sessionKey}: laps`, error)
  );
  const lap = quickestLap(laps, driverNumber);
  const samples = lap
    ? await measureOpenF1Usage(
        () =>
          getCarData({
            sessionKey,
            driverNumber,
            time: {
              gte: new Date(lap.startTime - MARGIN_MS),
              lte: new Date(lap.startTime + lap.duration * 1000 + MARGIN_MS)
            }
          }),
        { scope: 'telemetry', key: `${sessionKey}/${driverNumber}` }
      )
    : [];
  const telemetry = lap ? buildTelemetry(samples, lap) : null;
  if (!final) cacheLife('hours');
  else if (telemetry) cacheLife('max');
  else cacheLife('weeks');
  return telemetry;
};

export type TelemetryResult =
  { ok: true; telemetry: LapTelemetry } | { ok: false; reason: 'not-found' | 'failed' };

/* A driver's quickest race lap; `failed` when OpenF1 did, which nothing keeps */
export const getTelemetry = async ({
  sessionKey,
  driverNumber
}: {
  sessionKey: number;
  driverNumber: number;
}): Promise<TelemetryResult> => {
  try {
    const race = await getRaceBySessionKey(sessionKey);
    if (race?.status !== 'finished') return { ok: false, reason: 'not-found' };
    const telemetry = await fetchTelemetry({ sessionKey, driverNumber, endsAt: race.endsAt });
    return telemetry ? { ok: true, telemetry } : { ok: false, reason: 'not-found' };
  } catch (error) {
    unstable_rethrow(error);
    console.error(`Telemetry ${sessionKey}/${driverNumber} failed`, error);
    return { ok: false, reason: 'failed' };
  }
};
