// @vitest-environment node
import { prebuildReplays } from '~/lib/cron/prebuildReplays';
import { getSeason, getSeasonYears } from '~/lib/data';
import { Race } from '~/lib/season';
import { GET } from './route';

vi.mock('~/lib/cron/prebuildReplays', () => ({ prebuildReplays: vi.fn() }));
vi.mock('~/lib/data', () => ({ getSeason: vi.fn(), getSeasonYears: vi.fn() }));

const race = (
  sessionKey: number,
  { endsAt, status = 'finished' }: { endsAt: string; status?: string }
) => ({ sessionKey, endsAt, status }) as Race;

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
          race(11245, { endsAt: '2026-03-15T09:00:00Z' }),
          race(11436, { endsAt: '2026-12-06T15:00:00Z', status: 'upcoming' })
        ]
  );
  vi.mocked(prebuildReplays).mockResolvedValue({ built: [11428], cached: [], skipped: [] });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('GET /api/cron/replays', () => {
  it('pre-builds finished races newest first on our own origin, within maxDuration', async () => {
    const before = Date.now();
    const response = await cron('Bearer a-long-random-secret');
    const after = Date.now();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ built: [11428], cached: [], skipped: [] });
    const options = vi.mocked(prebuildReplays).mock.calls[0][0];
    expect(options.sessionKeys).toEqual([11428, 11245, 9839]);
    expect(options.origin).toBe('https://replay.example');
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
});
