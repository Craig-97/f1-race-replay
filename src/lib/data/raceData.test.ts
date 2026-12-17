// @vitest-environment node
import { cacheLife, cacheTag } from 'next/cache';
import { getDrivers, getLaps, getSessionResults, getStints } from '~/lib/openf1';
import { recordOpenF1Attempt } from '~/lib/openf1/usage';
import { getRaceDrivers, getRaceLaps, getRaceResultRows, getRaceStints } from './raceData';

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('~/lib/openf1', async importOriginal => ({
  ...(await importOriginal<object>()),
  getDrivers: vi.fn(),
  getLaps: vi.fn(),
  getStints: vi.fn(),
  getSessionResults: vi.fn()
}));

const getters = [
  { get: getRaceDrivers, request: getDrivers, scope: 'race-drivers' },
  { get: getRaceLaps, request: getLaps, scope: 'race-laps' },
  { get: getRaceStints, request: getStints, scope: 'race-stints' },
  { get: getRaceResultRows, request: getSessionResults, scope: 'race-results' }
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  for (const { request } of getters) {
    vi.mocked(request).mockImplementation(async () => {
      recordOpenF1Attempt({ endpoint: 'x', attempt: 0, status: 200, bytes: 10 });
      return [];
    });
  }
});

describe.each(getters)('$scope', ({ get, request, scope }) => {
  it('asks OpenF1 for the whole session once, tagged by race', async () => {
    await get({ sessionKey: 9839, final: true });

    expect(request).toHaveBeenCalledExactlyOnceWith({ sessionKey: 9839 });
    expect(cacheTag).toHaveBeenCalledWith('race-9839');
  });

  // Not for good: an empty or incomplete answer must not be pinned
  it('is kept for days once the result is final', async () => {
    await get({ sessionKey: 9839, final: true });

    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('days');
  });

  it('is kept for 5 minutes while the result may change, expiring within the hour', async () => {
    await get({ sessionKey: 9839, final: false });

    expect(cacheLife).toHaveBeenCalledExactlyOnceWith({
      stale: 300,
      revalidate: 300,
      expire: 3600
    });
  });

  it('logs its OpenF1 usage as its own line', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      await get({ sessionKey: 9839, final: true });

      const lines = (log.mock.calls as unknown[][])
        .filter(([label]) => label === 'OpenF1 usage')
        .map(([, line]) => JSON.parse(line as string));
      expect(lines).toEqual([expect.objectContaining({ scope, key: 9839, requests: 1 })]);
    } finally {
      log.mockRestore();
    }
  });

  it('passes a failure through, caching nothing of its own', async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error('OpenF1 responded 503'));

    await expect(get({ sessionKey: 9839, final: true })).rejects.toThrow('503');
  });
});
