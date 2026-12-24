import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { getStartingGrid, measureOpenF1Usage } from '~/lib/openf1';
import { ClassificationRow, resultMayChange } from '~/lib/season';
import { buildClassification } from './buildClassification';
import { getCommittedResults } from './committedRaces';
import { getRaceDrivers, getRaceResultRows } from './raceData';
import { RaceResultOptions } from './resultOptions';
import { rethrowFresh } from './rethrowFresh';

/*
 * The grid, or null when its request fails: the result is worth showing without it, and is then
 * kept only briefly
 */
const optionalGrid = async (qualifyingKey: number) => {
  try {
    return await measureOpenF1Usage(() => getStartingGrid({ sessionKey: qualifyingKey }), {
      scope: 'grid',
      key: qualifyingKey
    });
  } catch (error) {
    unstable_rethrow(error);
    console.warn(`Grid ${qualifyingKey} left out of the result`, error);
    return null;
  }
};

/*
 * A finished race's official classification from OpenF1. Two OpenF1 requests through the shared
 * getters (`raceData`), which the timeline build reads too, and one for the grid. Kept for good
 * once the result can't change (`resultMayChange`), for hours until then or when the grid's
 * request fails, for weeks when OpenF1 has no grid. Throws (and so caches nothing) when
 * OpenF1 has no P1 row yet; call it for finished races only.
 */
const fetchRaceResult = async ({
  sessionKey,
  endsAt,
  qualifyingKey
}: RaceResultOptions): Promise<ClassificationRow[]> => {
  'use cache: remote';
  const final = !resultMayChange(endsAt, Date.now());
  cacheTag(`race-${sessionKey}`);

  // Nested cached reads fail with a new error, so this entry isn't stored holding theirs
  // (`rethrowFresh`)
  const [results, drivers, grid] = await Promise.all([
    getRaceResultRows({ sessionKey, final }).catch(error =>
      rethrowFresh(`Race result ${sessionKey}: results`, error)
    ),
    getRaceDrivers({ sessionKey, final }).catch(error =>
      rethrowFresh(`Race result ${sessionKey}: drivers`, error)
    ),
    qualifyingKey === null ? [] : optionalGrid(qualifyingKey)
  ]);
  if (!results.some(result => result.position === 1)) {
    throw new Error(`No result yet for session ${sessionKey}`);
  }
  if (!final || !grid) cacheLife('hours');
  // OpenF1 has no grid for a few sessions, and may yet add one
  else if (qualifyingKey !== null && grid.length === 0) cacheLife('weeks');
  else cacheLife('max');
  return buildClassification({ results, drivers, grid: grid ?? [] });
};

/* A finished race's official classification: committed (`committedRaces`), else from OpenF1 */
export const getRaceResult = async (race: RaceResultOptions): Promise<ClassificationRow[]> =>
  getCommittedResults(race.sessionKey).classification ?? fetchRaceResult(race);
