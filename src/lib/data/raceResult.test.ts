// @vitest-environment node
import { cacheLife } from 'next/cache';
import { getRaceDrivers, getRaceResultRows } from './raceData';
import { getRaceResult } from './raceResult';

// The shared getters' own lifetimes are tested in raceData.test.ts
vi.mock('./raceData', async () => (await import('~/test/raceData')).raceDataPassThrough());
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

const BASE = 'https://api.openf1.org/v1/';
const NOW = Date.parse('2026-12-16T12:00:00Z');
const hours = (n: number) => n * 60 * 60 * 1000;

const BODIES: Record<string, unknown> = {
  session_result: [
    {
      session_key: 9839,
      meeting_key: 1276,
      driver_number: 4,
      position: 1,
      number_of_laps: 58,
      points: 25,
      dnf: false,
      dns: false,
      dsq: false,
      duration: 5000,
      gap_to_leader: 0
    }
  ],
  drivers: []
};

const endedAgo = (ms: number) => new Date(NOW - ms).toISOString();

describe('getRaceResult', () => {
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    vi.mocked(cacheLife).mockClear();
    log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', (url: string) => {
      const endpoint = url.replace(BASE, '').split('?')[0];
      return Promise.resolve(new Response(JSON.stringify(BODIES[endpoint])));
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    log.mockRestore();
  });

  it('rechecks the result hourly while a penalty could still change it', async () => {
    await getRaceResult({ sessionKey: 9839, endsAt: endedAgo(hours(2)), qualifyingKey: null });
    await getRaceResult({
      sessionKey: 9839,
      endsAt: endedAgo(hours(72) - 60_000),
      qualifyingKey: null
    });

    expect(vi.mocked(cacheLife).mock.calls).toEqual([['hours'], ['hours']]);
  });

  it('keeps the result for good from 3 days after the race', async () => {
    await getRaceResult({ sessionKey: 9839, endsAt: endedAgo(hours(72)), qualifyingKey: null });

    expect(vi.mocked(cacheLife).mock.calls).toEqual([['max']]);
  });

  it('reads the shared results and drivers, final only once the result is', async () => {
    await getRaceResult({ sessionKey: 9839, endsAt: endedAgo(hours(2)), qualifyingKey: null });
    expect(getRaceResultRows).toHaveBeenLastCalledWith({ sessionKey: 9839, final: false });
    expect(getRaceDrivers).toHaveBeenLastCalledWith({ sessionKey: 9839, final: false });

    await getRaceResult({ sessionKey: 9839, endsAt: endedAgo(hours(72)), qualifyingKey: null });
    expect(getRaceResultRows).toHaveBeenLastCalledWith({ sessionKey: 9839, final: true });
    expect(getRaceDrivers).toHaveBeenLastCalledWith({ sessionKey: 9839, final: true });
  });

  it('logs the OpenF1 usage of the shared results and drivers, a line each', async () => {
    await getRaceResult({ sessionKey: 9839, endsAt: endedAgo(hours(72)), qualifyingKey: null });

    const lines = (log.mock.calls as unknown[][])
      .filter(([label]) => label === 'OpenF1 usage')
      .map(([, line]) => JSON.parse(line as string));
    expect(lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ scope: 'race-results', key: 9839, outcome: 'ok', requests: 1 }),
        expect.objectContaining({ scope: 'race-drivers', key: 9839, outcome: 'ok', requests: 1 })
      ])
    );
    expect(lines).toHaveLength(2);
  });

  // QA: a shared getter's failure arrives as a new error, so this entry isn't stored holding it
  it.each([
    { name: 'results', get: getRaceResultRows },
    { name: 'drivers', get: getRaceDrivers }
  ])('fails with a new error when the shared $name fail', async ({ name, get }) => {
    const nested = new Error('OpenF1 responded 503');
    vi.mocked(get).mockRejectedValueOnce(nested);

    const error = await getRaceResult({
      sessionKey: 9839,
      endsAt: endedAgo(hours(96)),
      qualifyingKey: null
    }).catch((thrown: unknown) => thrown);

    expect(error).toMatchObject({ message: `Race result 9839: ${name} failed`, cause: nested });
  });

  // QA: the settled-or-not boundary is the same instant for the entry and the rows it reads
  it('reads final rows exactly when it keeps itself for good', async () => {
    await getRaceResult({ sessionKey: 9839, endsAt: endedAgo(hours(72) - 1), qualifyingKey: null });
    expect(getRaceResultRows).toHaveBeenLastCalledWith({ sessionKey: 9839, final: false });
    expect(vi.mocked(cacheLife).mock.lastCall).toEqual(['hours']);

    await getRaceResult({ sessionKey: 9839, endsAt: endedAgo(hours(72)), qualifyingKey: null });
    expect(getRaceResultRows).toHaveBeenLastCalledWith({ sessionKey: 9839, final: true });
    expect(vi.mocked(cacheLife).mock.lastCall).toEqual(['max']);
  });
});
