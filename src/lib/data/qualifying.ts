import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { getDrivers, getSessionResults, measureOpenF1Usage } from '~/lib/openf1';
import { QualifyingRow, resultMayChange } from '~/lib/season';
import { buildQualifying } from './buildQualifying';
import { getCommittedResults } from './committedRaces';

interface QualifyingOptions {
  /* The race the qualifying was for */
  sessionKey: number;
  qualifyingKey: number | null;
  /* The race's end (ISO) */
  endsAt: string;
}

/*
 * Qualifying for a race. Two OpenF1 requests. Kept for good once the race's result can't
 * change and qualifying has a pole; rechecked hourly until then, or every minute while it has none
 * and the race hasn't been run (an empty list means OpenF1 has none yet).
 */
const fetchQualifying = async ({
  sessionKey,
  qualifyingKey,
  endsAt
}: QualifyingOptions & { qualifyingKey: number }): Promise<QualifyingRow[]> => {
  'use cache: remote';
  cacheTag(`race-${sessionKey}`);

  const [results, drivers] = await measureOpenF1Usage(
    () =>
      Promise.all([
        getSessionResults({ sessionKey: qualifyingKey }),
        getDrivers({ sessionKey: qualifyingKey })
      ]),
    { scope: 'qualifying', key: qualifyingKey }
  );
  const rows = buildQualifying({ results, drivers, year: new Date(endsAt).getUTCFullYear() });
  const complete = rows.some(row => row.position === 1) && drivers.length > 0;
  if (complete && !resultMayChange(endsAt, Date.now())) cacheLife('max');
  // Qualifying has just been run and the race hasn't: its times may arrive any minute
  else if (!complete && Date.now() < Date.parse(endsAt)) cacheLife('minutes');
  else cacheLife('hours');
  return rows;
};

/* Qualifying for a race: committed (`committedRaces`), else from OpenF1; [] for none */
export const getQualifying = async ({
  qualifyingKey,
  ...race
}: QualifyingOptions): Promise<QualifyingRow[]> => {
  const committed = getCommittedResults(race.sessionKey).qualifying;
  if (committed) return committed;
  return qualifyingKey === null ? [] : fetchQualifying({ ...race, qualifyingKey });
};
