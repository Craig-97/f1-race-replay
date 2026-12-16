import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { getDrivers, getSessionResults, measureOpenF1Usage } from '~/lib/openf1';
import { ClassificationRow } from '~/lib/season';
import { buildClassification } from './buildClassification';

/*
 * A finished race's official classification. Two OpenF1 requests, kept for good. Throws (and so
 * caches nothing) when OpenF1 has no P1 row yet; call it for finished races only.
 */
export const getRaceResult = async (sessionKey: number): Promise<ClassificationRow[]> => {
  'use cache';
  cacheLife('max');
  cacheTag(`race-${sessionKey}`);

  return measureOpenF1Usage(
    async () => {
      const [results, drivers] = await Promise.all([
        getSessionResults({ sessionKey }),
        getDrivers({ sessionKey })
      ]);
      if (!results.some(result => result.position === 1)) {
        throw new Error(`No result yet for session ${sessionKey}`);
      }
      return buildClassification({ results, drivers });
    },
    { scope: 'race-result', key: sessionKey }
  );
};
