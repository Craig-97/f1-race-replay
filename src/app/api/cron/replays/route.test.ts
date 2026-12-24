// @vitest-environment node
import { prebuildReplays } from '~/lib/cron/prebuildReplays';
import { getSeason, getSeasonYears } from '~/lib/data';
import { Race } from '~/lib/season';
import { GET } from './route';
import { makeRace } from '~/test/races';

vi.mock('~/lib/cron/prebuildReplays', () => ({ prebuildReplays: vi.fn() }));
vi.mock('~/lib/data', () => ({ getSeason: vi.fn(), getSeasonYears: vi.fn() }));

const race = (
  sessionKey: number,
  { endsAt, status = 'finished', sprint = null, sessions = [] }: Partial<Race> & { endsAt: string }
) => ({ sessionKey, endsAt, status, sprint, sessions }) as Race;

const cron = (authorization?: string) =>
  GET(
    new Request('https://replay.example/api/cron/replays', {
      headers: authorization ? { authorization } : {}
    })
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('CRON_SECRET', 'a-long-random-secret');
  vi.mocked(getSeasonYears).mockResolvedValue([2025, 2026]);
  vi.mocked(getSeason).mockImplementation(async year =>
    year === 2025
      ? [race(9839, { endsAt: '2025-12-07T15:00:00Z' })]
      : [
          race(11428, { endsAt: '2026-11-29T18:00:00Z' }),
          race(11245, {
            endsAt: '2026-03-15T09:00:00Z',
            sprint: {
              ...makeRace(),
              sessionKey: 11240,
              endsAt: '2026-03-14T04:00:00Z',
              status: 'finished'
            },
            sessions: [
              {
                kind: 'qualifying',
                sessionKey: 11241,
                startsAt: '2026-03-14T07:00:00Z',
                endsAt: '2026-03-14T08:00:00Z',
                status: 'finished'
              }
            ]
          }),
          race(11436, { endsAt: '2026-12-06T15:00:00Z', status: 'upcoming' })
        ]
  );
  vi.mocked(prebuildReplays).mockResolvedValue({ built: [11428], cached: [], skipped: [] });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('GET /api/cron/replays', () => {
  it('pre-builds finished races, sprints and qualifying newest first, within maxDuration', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const before = Date.now();
    const response = await cron('Bearer a-long-random-secret');
    const after = Date.now();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ built: [11428], cached: [], skipped: [] });
    const options = vi.mocked(prebuildReplays).mock.calls[0][0];
    expect(options.sessionKeys).toEqual([11428, 11245, 11241, 11240, 9839]);
    // Through the data layer, not our own URL (which Deployment Protection could refuse)
    expect(options).not.toHaveProperty('origin');
    // 300 s maxDuration less a 10 s margin, from when the run started
    expect(options.deadline).toBeGreaterThanOrEqual(before + 290_000);
    expect(options.deadline).toBeLessThanOrEqual(after + 290_000);
  });

  it.each([
    ['no header', undefined],
    ['a wrong secret', 'Bearer not-the-secret'],
    ['the secret without Bearer', 'a-long-random-secret']
  ])('is 401 with %s', async (_, authorization) => {
    expect((await cron(authorization)).status).toBe(401);
    expect(prebuildReplays).not.toHaveBeenCalled();
  });

  it('is 401 for everyone when CRON_SECRET isn’t set', async () => {
    vi.stubEnv('CRON_SECRET', '');

    expect((await cron('Bearer ')).status).toBe(401);
    expect((await cron('Bearer undefined')).status).toBe(401);
    expect(prebuildReplays).not.toHaveBeenCalled();
  });

  it.each([
    ['the season years', () => vi.mocked(getSeasonYears).mockRejectedValue(new Error('503'))],
    ['a season', () => vi.mocked(getSeason).mockRejectedValue(new Error('503'))]
  ])('is 503 with a summary when OpenF1 fails on %s', async (_, fail) => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fail();

    const response = await cron('Bearer a-long-random-secret');

    const summary = { built: [], cached: [], skipped: [], stopped: 'seasons' };
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual(summary);
    expect(log).toHaveBeenCalledWith('Replay pre-build', JSON.stringify(summary));
    expect(error).toHaveBeenCalledWith(
      'Replay pre-build failed',
      expect.objectContaining({ message: '503' })
    );
    expect(prebuildReplays).not.toHaveBeenCalled();
  });
});
