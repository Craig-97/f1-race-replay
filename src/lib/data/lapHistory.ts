import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { cachedResultMayChange, LapHistory, resultMayChange } from '~/lib/season';
import { buildLapHistory } from './buildLapHistory';
import { getCommittedResults } from './committedRaces';
import { getRaceLaps, getRaceStints } from './raceData';
import { getRaceResult } from './raceResult';
import { RaceResultOptions } from './resultOptions';
import { rethrowFresh } from './rethrowFresh';

/*
 * A finished race lap by lap. Two OpenF1 requests (laps and stints, through the shared getters)
 * plus the cached classification. Kept for good once every car has tyres and the classification it
 * read can't change any more, for weeks if only some have; rechecked hourly until then. Null when OpenF1 has no laps yet.
 */
const fetchLapHistory = async ({
  sessionKey,
  endsAt,
  qualifyingKey
}: RaceResultOptions): Promise<LapHistory | null> => {
  'use cache: remote';
  cacheTag(`race-${sessionKey}`);

  const now = Date.now();
  const final = !resultMayChange(endsAt, now);
  // Nested cached reads fail with a new error, so this entry isn't stored holding theirs
  // (`rethrowFresh`)
  const [laps, stints, classification] = await Promise.all([
    getRaceLaps({ sessionKey, final }).catch(error =>
      rethrowFresh(`Lap history ${sessionKey}: laps`, error)
    ),
    getRaceStints({ sessionKey, final }).catch(error =>
      rethrowFresh(`Lap history ${sessionKey}: stints`, error)
    ),
    getRaceResult({ sessionKey, endsAt, qualifyingKey }).catch(error =>
      rethrowFresh(`Lap history ${sessionKey}: race result`, error)
    )
  ]);
  const history = buildLapHistory({ laps, stints, classification });
  const hasTyres = history?.drivers.some(driver => driver.stints.length > 0) ?? false;
  const complete =
    !!history?.drivers.length && history.drivers.every(driver => driver.stints.length > 0);
  if (cachedResultMayChange(endsAt, now) || !hasTyres) cacheLife('hours');
  else if (complete) cacheLife('max');
  // OpenF1 may never fill in the last gaps, so those aren't asked about every hour
  else cacheLife('weeks');
  return history;
};

/* A finished race lap by lap: committed (`committedRaces`), else from OpenF1 */
export const getLapHistory = async (race: RaceResultOptions): Promise<LapHistory | null> =>
  getCommittedResults(race.sessionKey).laps ?? fetchLapHistory(race);
