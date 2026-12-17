// @vitest-environment node
/*
 * End to end, OpenF1 to the route's response: a race whose data is too thin to build from is a
 * cached "can't be replayed" answer, not an OpenF1 failure the visitor is told to retry.
 */
import { cacheLife } from 'next/cache';
import { connection } from 'next/server';
import { GET } from '~/app/api/replays/[sessionKey]/route';
import { Comparison } from '~/lib/openf1';
import { openf1Fetch } from '~/lib/openf1/client';
import { Race } from '~/lib/season';
import { getReplayTimeline } from './replay';
import { getRaceBySessionKey } from './season';
import {
  at,
  drivers,
  intervals,
  laps,
  location,
  pits,
  positions,
  raceControl,
  results,
  stints,
  weather
} from '~/test/fixtures/replayRace';
import { THIN_RACES } from '~/test/fixtures/thinRaces';

// The shared getters' own lifetimes are tested in raceData.test.ts
vi.mock('./raceData', async () => (await import('~/test/raceData')).raceDataPassThrough());
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/server', () => ({ connection: vi.fn() }));
vi.mock('~/lib/openf1/client', () => ({ openf1Fetch: vi.fn() }));
vi.mock('./season', () => ({ getRaceBySessionKey: vi.fn(), getLatestRace: vi.fn() }));

const SESSION_KEY = 11428;
const ROWS: Record<string, unknown[]> = {
  drivers,
  laps,
  position: positions,
  intervals,
  stints,
  pit: pits,
  race_control: raceControl,
  session_result: results,
  weather
};

/* OpenF1 answering from the synthetic race with `rows` swapped in */
const openf1 = (rows: Record<string, unknown[]>) =>
  vi.mocked(openf1Fetch).mockImplementation(((
    endpoint: string,
    params: Record<string, unknown> = {}
  ) => {
    if (endpoint !== 'location') return Promise.resolve({ ...ROWS, ...rows }[endpoint]);
    const wanted = [params.driver_number].flat();
    const { gte, lte } = params.date as Comparison;
    return Promise.resolve(
      location.filter(
        sample =>
          wanted.includes(sample.driverNumber) &&
          sample.time >= Number(gte) &&
          sample.time <= Number(lte)
      )
    );
  }) as typeof openf1Fetch);

const get = () =>
  GET(new Request(`http://localhost/api/replays/${SESSION_KEY}`), {
    params: Promise.resolve({ sessionKey: String(SESSION_KEY) })
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  // Finished a year ago: its result is final
  vi.mocked(getRaceBySessionKey).mockResolvedValue({
    sessionKey: SESSION_KEY,
    status: 'finished',
    startsAt: new Date(at(-3600)).toISOString(),
    endsAt: new Date(at(3600)).toISOString(),
    circuitKey: 9999
  } as Race);
});

afterEach(() => vi.restoreAllMocks());

describe.each(THIN_RACES)('a race with $name', ({ rows }) => {
  beforeEach(() => openf1(rows));

  it('is unavailable, kept for weeks (an old race)', async () => {
    expect(await getReplayTimeline(SESSION_KEY)).toMatchObject({
      ok: false,
      reason: 'unavailable'
    });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('weeks');
    expect(console.error).not.toHaveBeenCalled();
  });

  it('tells the visitor it can’t be replayed (409), not to try again', async () => {
    const response = await get();

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      reason: 'unavailable',
      message: "This race's data isn't complete enough to replay yet."
    });
    expect(connection).not.toHaveBeenCalled();
  });
});

describe('the same race with its data complete', () => {
  it('builds, so the thin races fail on their data alone', async () => {
    openf1({});

    expect((await get()).status).toBe(200);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('max');
  });
});

describe('a bug in the same steps', () => {
  it('still fails, uncached, and the visitor is told to try again', async () => {
    // Laps that aren't a list break the build with a TypeError, not missing data
    openf1({ laps: null as unknown as unknown[] });
    const response = await get();

    expect(response.status).toBe(503);
    expect(cacheLife).not.toHaveBeenCalled();
    expect(connection).toHaveBeenCalled();
  });
});
