import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { ClassificationRow, resultMayChange } from '~/lib/season';
import { buildClassification } from './buildClassification';
import { getRaceDrivers, getRaceResultRows } from './raceData';
import { rethrowFresh } from './rethrowFresh';

/*
 * A finished race's official classification. Two OpenF1 requests through the shared getters
 * (`raceData`), which the timeline build reads too. Kept for good once the result
 * can't change (`resultMayChange`), for hours until then. Throws (and so caches nothing) when
 * OpenF1 has no P1 row yet; call it for finished races only.
 */
export const getRaceResult = async ({
  sessionKey,
  endsAt
}: {
  sessionKey: number;
  /* The race's end (ISO) */
  endsAt: string;
}): Promise<ClassificationRow[]> => {
  'use cache: remote';
  const final = !resultMayChange(endsAt, Date.now());
  if (final) cacheLife('max');
  else cacheLife('hours');
  cacheTag(`race-${sessionKey}`);

  // Nested cached reads fail with a new error, so this entry isn't stored holding theirs
  // (`rethrowFresh`)
  const [results, drivers] = await Promise.all([
    getRaceResultRows({ sessionKey, final }).catch(error =>
      rethrowFresh(`Race result ${sessionKey}: results`, error)
    ),
    getRaceDrivers({ sessionKey, final }).catch(error =>
      rethrowFresh(`Race result ${sessionKey}: drivers`, error)
    )
  ]);
  if (!results.some(result => result.position === 1)) {
    throw new Error(`No result yet for session ${sessionKey}`);
  }
  return buildClassification({ results, drivers });
};
