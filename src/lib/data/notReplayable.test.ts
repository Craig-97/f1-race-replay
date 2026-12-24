// @vitest-environment node
/*
 * End to end, OpenF1 to the route's response: a race whose data is too thin to build from is a
 * cached "can't be replayed" answer, not an OpenF1 failure the visitor is told to retry.
 */
import { cacheLife } from 'next/cache';
import { connection } from 'next/server';
import { getReplayTimeline } from './replay';
import { getReplaySession } from './season';
import { THIN_RACES } from '~/test/fixtures/thinRaces';
import {
  answerFromRace,
  finishedRace,
  getReplayResponse,
  SESSION_KEY
} from '~/test/replayRaceOpenF1';

// The shared getters' own lifetimes are tested in raceData.test.ts
vi.mock('./raceData', async () => (await import('~/test/raceData')).raceDataPassThrough());
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/server', () => ({ connection: vi.fn() }));
vi.mock('~/lib/openf1/client', () => ({ openf1Fetch: vi.fn() }));
vi.mock('./season', () => ({ getReplaySession: vi.fn(), getLatestRace: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.mocked(getReplaySession).mockResolvedValue({ kind: 'race', race: finishedRace });
});

afterEach(() => vi.restoreAllMocks());

describe.each(THIN_RACES)('a race with $name', ({ rows }) => {
  beforeEach(() => answerFromRace({ rows }));

  it('is unavailable, kept for weeks (an old race)', async () => {
    expect(await getReplayTimeline(SESSION_KEY)).toMatchObject({
      ok: false,
      reason: 'unavailable'
    });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('weeks');
    expect(console.error).not.toHaveBeenCalled();
  });

  it('tells the visitor it can’t be replayed (409), not to try again', async () => {
    const response = await getReplayResponse();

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
    answerFromRace();

    expect((await getReplayResponse()).status).toBe(200);
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('max');
  });
});

describe('a bug in the same steps', () => {
  it('still fails, uncached, and the visitor is told to try again', async () => {
    // Laps that aren't a list break the build with a TypeError, not missing data
    answerFromRace({ rows: { laps: null as unknown as unknown[] } });
    const response = await getReplayResponse();

    expect(response.status).toBe(503);
    expect(cacheLife).not.toHaveBeenCalled();
    expect(connection).toHaveBeenCalled();
  });
});
