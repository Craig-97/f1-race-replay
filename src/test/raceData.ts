import * as openf1 from '~/lib/openf1';

type Options = { sessionKey: number; final: boolean };

const measured = <T>(scope: string, get: (filter: { sessionKey: number }) => Promise<T>) =>
  vi.fn(({ sessionKey }: Options) =>
    openf1.measureOpenF1Usage(() => get({ sessionKey }), { scope, key: sessionKey })
  );

/*
 * `src/lib/data/raceData` without its cache lifetimes, for tests of the entries that read it:
 * `vi.mock('./raceData', async () => (await import('~/test/raceData')).raceDataPassThrough())`.
 * Each getter still asks (mocked) OpenF1 and logs its own usage line, but calls no `cacheLife`,
 * so a test sees only the lifetime of the entry it tests.
 */
export const raceDataPassThrough = () => ({
  getRaceDrivers: measured('race-drivers', openf1.getDrivers),
  getRaceLaps: measured('race-laps', openf1.getLaps),
  getRaceStints: measured('race-stints', openf1.getStints),
  getRaceResultRows: measured('race-results', openf1.getSessionResults)
});
