// @vitest-environment node
import { cacheLife } from 'next/cache';
import { getDrivers, getSessionResults } from '~/lib/openf1';
import { buildLapHistory } from './buildLapHistory';
import { buildQualifying } from './buildQualifying';
import { getLapHistory } from './lapHistory';
import { getQualifying } from './qualifying';
import { getRaceLaps, getRaceStints } from './raceData';
import { getRaceResult } from './raceResult';

/* How long the qualifying and lap history entries are kept, and that they hold no nested error */
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('~/lib/openf1', async importOriginal => ({
  ...(await importOriginal<object>()),
  getDrivers: vi.fn(),
  getSessionResults: vi.fn()
}));
vi.mock('./raceData', () => ({ getRaceLaps: vi.fn(), getRaceStints: vi.fn() }));
vi.mock('./raceResult', () => ({ getRaceResult: vi.fn() }));
vi.mock('./buildLapHistory', () => ({ buildLapHistory: vi.fn() }));
vi.mock('./buildQualifying', () => ({ buildQualifying: vi.fn() }));

const NOW = Date.parse('2026-12-16T12:00:00Z');
const race = (hoursAgo: number) => ({
  sessionKey: 1,
  qualifyingKey: 2,
  endsAt: new Date(NOW - hoursAgo * 3_600_000).toISOString()
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  vi.mocked(getDrivers).mockResolvedValue([{} as never]);
  vi.mocked(getSessionResults).mockResolvedValue([]);
  vi.mocked(buildQualifying).mockReturnValue([{ position: 1 } as never]);
  vi.mocked(getRaceLaps).mockResolvedValue([]);
  vi.mocked(getRaceStints).mockResolvedValue([]);
  vi.mocked(getRaceResult).mockResolvedValue([]);
  vi.mocked(buildLapHistory).mockReturnValue({ drivers: [{ stints: [{}] }] } as never);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getQualifying', () => {
  it.each([
    { hours: 71, life: 'hours' },
    { hours: 72, life: 'max' }
  ])('is kept for $life $hours h after the race', async ({ hours, life }) => {
    await getQualifying(race(hours));
    expect(vi.mocked(cacheLife).mock.calls).toEqual([[life]]);
  });

  it('is asked for again hourly while it has no pole', async () => {
    vi.mocked(buildQualifying).mockReturnValue([]);
    await getQualifying(race(200));
    expect(vi.mocked(cacheLife).mock.calls).toEqual([['hours']]);
  });

  it('is empty, without a request, for a race with no qualifying', async () => {
    expect(await getQualifying({ ...race(200), qualifyingKey: null })).toEqual([]);
    expect(getSessionResults).not.toHaveBeenCalled();
  });
});

describe('getLapHistory', () => {
  // A day later: the classification it reads may be a day old
  it.each([
    { hours: 95, life: 'hours' },
    { hours: 96, life: 'max' }
  ])('is kept for $life $hours h after the race', async ({ hours, life }) => {
    await getLapHistory(race(hours));
    expect(vi.mocked(cacheLife).mock.calls).toEqual([[life]]);
  });

  it.each([null, { drivers: [{ stints: [] }] }])(
    'is asked for again hourly while it is %j',
    async history => {
      vi.mocked(buildLapHistory).mockReturnValue(history as never);
      await getLapHistory(race(200));
      expect(vi.mocked(cacheLife).mock.calls).toEqual([['hours']]);
    }
  );

  it('is kept for weeks when only some cars have tyres', async () => {
    vi.mocked(buildLapHistory).mockReturnValue({
      drivers: [{ stints: [{}] }, { stints: [] }]
    } as never);
    await getLapHistory(race(200));
    expect(vi.mocked(cacheLife).mock.calls).toEqual([['weeks']]);
  });

  it.each([
    { name: 'laps', get: getRaceLaps },
    { name: 'stints', get: getRaceStints },
    { name: 'race result', get: getRaceResult }
  ])('fails with a new error when the $name fail', async ({ name, get }) => {
    const nested = new Error('OpenF1 responded 503');
    vi.mocked(get).mockRejectedValueOnce(nested);
    await expect(getLapHistory(race(200))).rejects.toMatchObject({
      message: `Lap history 1: ${name} failed`,
      cause: nested
    });
    expect(cacheLife).not.toHaveBeenCalled();
  });
});
