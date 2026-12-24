// @vitest-environment node
import { cacheLife } from 'next/cache';
import { recordOpenF1Attempt } from '~/lib/openf1/usage';
import { NotReplayableError, REPLAY_VERSION, ReplayTimeline } from '~/lib/replay';
import { Race } from '~/lib/season';
import { assembleTimeline, OptionalData } from './assembleTimeline';
import { getReplayTimeline } from './replay';
import { getReplaySession } from './season';

// The shared getters' own lifetimes are tested in raceData.test.ts
vi.mock('./raceData', async () => (await import('~/test/raceData')).raceDataPassThrough());
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('./season', () => ({ getReplaySession: vi.fn() }));
vi.mock('./assembleTimeline', () => ({ assembleTimeline: vi.fn() }));

const days = (n: number) => n * 24 * 60 * 60 * 1000;
const now = Date.parse('2026-12-03T12:00:00Z');
const timeline = {
  version: REPLAY_VERSION,
  sessionKey: 11428,
  weather: [[0, 220, 270, 86, 14, 225, 0]]
} as ReplayTimeline;

const race = (sessionKey: number, { status = 'finished', endedAgo = days(4) } = {}) =>
  ({
    sessionKey,
    status,
    startsAt: new Date(now - endedAgo - days(0.1)).toISOString(),
    endsAt: new Date(now - endedAgo).toISOString()
  }) as Race;

const season = (races: Race[]) => {
  vi.mocked(getReplaySession).mockImplementation(async sessionKey => {
    const found = races.find(r => r.sessionKey === sessionKey);
    return found ? { kind: 'race', race: found } : null;
  });
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  vi.clearAllMocks();
  vi.mocked(assembleTimeline).mockResolvedValue({ timeline, missing: [] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getReplayTimeline', () => {
  // The cron reads it to tell a fresh entry from one served stale and rebuilt in the background
  it.each([
    { what: 'a final timeline', endedAgo: days(4), missing: [], life: 'max', stale: days(30) },
    {
      what: 'a settling timeline',
      endedAgo: days(1),
      missing: [],
      life: 'hours',
      stale: 3_600_000
    },
    {
      what: 'a partial timeline',
      endedAgo: days(4),
      missing: ['weather'] as OptionalData[],
      life: 'hours',
      stale: 3_600_000
    }
  ])('says when $what goes stale ($life)', async ({ endedAgo, missing, life, stale }) => {
    season([race(11428, { endedAgo })]);
    vi.mocked(assembleTimeline).mockResolvedValue({ timeline, missing });

    expect(await getReplayTimeline(11428)).toMatchObject({
      ok: true,
      builtAt: now,
      // A second before Next counts it stale
      staleAt: now + stale - 1000
    });
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith(life);
  });

  it.each([
    { what: 'settling', endedAgo: days(1), life: 'minutes', stale: 60_000 },
    { what: 'final', endedAgo: days(4), life: 'weeks', stale: days(7) }
  ])('says when an unavailable answer goes stale ($what)', async ({ endedAgo, life, stale }) => {
    season([race(11428, { endedAgo })]);
    vi.mocked(assembleTimeline).mockRejectedValueOnce(new NotReplayableError(11428, ['thin']));

    expect(await getReplayTimeline(11428)).toEqual({
      ok: false,
      reason: 'unavailable',
      builtAt: now,
      staleAt: now + stale - 1000
    });
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith(life);
  });

  it('matches Next’s default cacheLife profiles', async () => {
    const { defaultConfig } = await import('next/dist/server/config-shared');
    const { TIMELINE_REVALIDATE_S } = await import('./replay');
    const profiles = defaultConfig.cacheLife as Record<string, { revalidate?: number }>;
    for (const [life, seconds] of Object.entries(TIMELINE_REVALIDATE_S)) {
      expect(profiles[life].revalidate).toBe(seconds);
    }
  });

  it('builds a finished race, settling only in its first 3 days', async () => {
    season([race(11428), race(11430, { endedAgo: days(1) })]);

    expect(await getReplayTimeline(11428)).toMatchObject({ ok: true, timeline, partial: false });
    expect(vi.mocked(assembleTimeline)).toHaveBeenLastCalledWith(
      expect.objectContaining({ sessionKey: 11428, settling: false })
    );
    await getReplayTimeline(11430);
    expect(vi.mocked(assembleTimeline)).toHaveBeenLastCalledWith(
      expect.objectContaining({ sessionKey: 11430, settling: true })
    );
  });

  it('is not-found for a key that isn’t a race in any season', async () => {
    season([race(11428)]);

    expect(await getReplayTimeline(99)).toEqual({ ok: false, reason: 'not-found' });
    expect(vi.mocked(assembleTimeline)).not.toHaveBeenCalled();
  });

  it('is not-finished for a race that hasn’t finished', async () => {
    season([race(11436, { status: 'upcoming' }), race(11430, { status: 'pending' })]);

    expect(await getReplayTimeline(11436)).toEqual({ ok: false, reason: 'not-finished' });
    expect(await getReplayTimeline(11430)).toEqual({ ok: false, reason: 'not-finished' });
    expect(vi.mocked(assembleTimeline)).not.toHaveBeenCalled();
  });

  it('is unavailable when an old race’s data is incomplete, kept for weeks', async () => {
    season([race(11428)]);
    vi.mocked(assembleTimeline).mockRejectedValueOnce(
      new NotReplayableError(11428, ['car 1: laps up to 3 of 57'])
    );

    expect(await getReplayTimeline(11428)).toMatchObject({ ok: false, reason: 'unavailable' });
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('weeks');
  });

  it('keeps an unavailable replay for minutes while the result may change', async () => {
    season([race(11430, { endedAgo: days(1) })]);
    vi.mocked(assembleTimeline).mockRejectedValueOnce(
      new NotReplayableError(11430, ['car 1: laps up to 3 of 57'])
    );

    expect(await getReplayTimeline(11430)).toMatchObject({ ok: false, reason: 'unavailable' });
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('minutes');
  });

  // QA: the switch from minutes to weeks is the instant `resultMayChange` turns false
  it.each([
    { endedAgo: days(3) - 1, life: 'minutes' },
    { endedAgo: days(3), life: 'weeks' }
  ])(
    'keeps an unavailable replay $endedAgo ms after the race for $life',
    async ({ endedAgo, life }) => {
      season([race(11430, { endedAgo })]);
      vi.mocked(assembleTimeline).mockRejectedValueOnce(
        new NotReplayableError(11430, ['car 1: laps up to 3 of 57'])
      );

      expect(await getReplayTimeline(11430)).toMatchObject({ ok: false, reason: 'unavailable' });
      expect(vi.mocked(assembleTimeline)).toHaveBeenLastCalledWith(
        expect.objectContaining({ settling: life === 'minutes' })
      );
      expect(vi.mocked(cacheLife).mock.calls).toEqual([[life]]);
    }
  );

  it('has failed (nothing kept) when OpenF1 fails or is too slow', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    season([race(11428)]);
    vi.mocked(assembleTimeline).mockRejectedValueOnce(new Error('OpenF1 responded 429'));

    expect(await getReplayTimeline(11428)).toEqual({ ok: false, reason: 'failed' });
    expect(logged).toHaveBeenCalledOnce();
  });

  it('has failed when the season lookup fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(getReplaySession).mockRejectedValueOnce(new Error('OpenF1 responded 429'));

    expect(await getReplayTimeline(11428)).toEqual({ ok: false, reason: 'failed' });
  });

  it('keeps a built timeline for good once the race is settled', async () => {
    season([race(11428)]);

    await getReplayTimeline(11428);
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('max');
  });

  it('keeps a good timeline for hours only while its result may change', async () => {
    season([
      race(11430, { endedAgo: days(1) }),
      race(11431, { endedAgo: days(3) - 60_000 }),
      race(11432, { endedAgo: days(3) })
    ]);

    // Its positions and weather are good, but a penalty could still change the final order
    await getReplayTimeline(11430);
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('hours');
    await getReplayTimeline(11431);
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('hours');
    await getReplayTimeline(11432);
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('max');
  });

  it('keeps approximate positions or missing weather for good once the result is final', async () => {
    // Data quality no longer sets the lifetime: only the 3 days after the race do
    season([race(11428)]);
    const incomplete = [
      { ...timeline, positionQuality: 'approximate' as const },
      { ...timeline, weather: [] }
    ];

    for (const built of incomplete) {
      vi.mocked(assembleTimeline).mockResolvedValueOnce({ timeline: built, missing: [] });
      expect(await getReplayTimeline(11428)).toMatchObject({
        ok: true,
        timeline: built,
        partial: false
      });
      expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('max');
    }
  });
});

describe('a timeline built without weather or pit stops', () => {
  const partial = {
    timeline: { ...timeline, weather: [] },
    missing: ['weather'] as OptionalData[]
  };

  it('is kept for hours even once the result is final', async () => {
    season([race(11428)]);
    vi.mocked(assembleTimeline).mockResolvedValueOnce(partial);

    expect(await getReplayTimeline(11428)).toMatchObject({
      ok: true,
      timeline: partial.timeline,
      partial: true
    });
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('hours');
  });

  // QA: hours at any age, with pit stops, both, or while settling
  it('is kept for hours whatever was left out, settling or not', async () => {
    season([race(11428), race(11430, { endedAgo: days(1) })]);

    for (const missing of [['pit stops'], ['pit stops', 'weather']] as OptionalData[][]) {
      for (const sessionKey of [11428, 11430]) {
        vi.mocked(assembleTimeline).mockResolvedValueOnce({ timeline, missing });
        expect(await getReplayTimeline(sessionKey)).toMatchObject({
          ok: true,
          timeline,
          partial: true
        });
        expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('hours');
        expect(vi.mocked(cacheLife)).not.toHaveBeenCalledWith('max');
        vi.mocked(cacheLife).mockClear();
      }
    }
  });

  // QA: a race long finished (a year ago) is still short-lived when degraded
  it('is kept for hours for a race a year old', async () => {
    season([race(11428, { endedAgo: days(365) })]);
    vi.mocked(assembleTimeline).mockResolvedValueOnce(partial);

    await getReplayTimeline(11428);
    expect(vi.mocked(cacheLife)).toHaveBeenCalledOnce();
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('hours');
  });

  it('does not make the next clean build short-lived', async () => {
    season([race(11428)]);
    vi.mocked(assembleTimeline).mockResolvedValueOnce(partial);
    await getReplayTimeline(11428);

    await getReplayTimeline(11428);
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('max');
  });
});

describe('OpenF1 usage of a build', () => {
  let log: ReturnType<typeof vi.spyOn>;

  /* A build that sends two requests to OpenF1, then gives `result` */
  const build = (result: () => Promise<{ timeline: ReplayTimeline; missing: OptionalData[] }>) =>
    vi.mocked(assembleTimeline).mockImplementationOnce(async () => {
      recordOpenF1Attempt({ endpoint: 'laps', attempt: 0, status: 200, bytes: 100 });
      recordOpenF1Attempt({ endpoint: 'laps', attempt: 1, status: 200, bytes: 100 });
      return result();
    });

  const lines = () =>
    (log.mock.calls as unknown[][])
      .filter(([label]) => label === 'OpenF1 usage')
      .map(([, line]) => JSON.parse(line as string) as Record<string, unknown>);

  beforeEach(() => {
    log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    season([race(11428), race(11430, { endedAgo: days(1) })]);
  });

  afterEach(() => vi.restoreAllMocks());

  it('logs one line for a built timeline, with its requests and retries', async () => {
    build(async () => ({ timeline, missing: [] }));

    await getReplayTimeline(11428);

    expect(lines()).toEqual([
      expect.objectContaining({
        scope: 'timeline',
        key: 11428,
        outcome: 'built',
        requests: 2,
        retries: 1
      })
    ]);
  });

  it('logs built-settling for a race whose result may still change, kept for hours', async () => {
    // Complete data: the 3 days after the race alone keep it for hours
    build(async () => ({ timeline, missing: [] }));

    await getReplayTimeline(11430);

    expect(lines()).toEqual([expect.objectContaining({ outcome: 'built-settling' })]);
  });

  it('logs built-partial for a build without weather or pit stops', async () => {
    build(async () => ({ timeline, missing: ['pit stops'] }));

    await getReplayTimeline(11428);

    expect(lines()).toEqual([expect.objectContaining({ outcome: 'built-partial' })]);
  });

  // QA: built-partial wins over built-settling, and does not leak into the next build
  it('logs built-partial while settling, then built-settling and built for clean builds', async () => {
    build(async () => ({ timeline, missing: ['weather'] }));
    build(async () => ({ timeline, missing: [] }));
    build(async () => ({ timeline, missing: [] }));

    await getReplayTimeline(11430);
    await getReplayTimeline(11430);
    await getReplayTimeline(11428);

    expect(lines().map(line => line.outcome)).toEqual(['built-partial', 'built-settling', 'built']);
  });

  it('logs unavailable when the data is incomplete', async () => {
    build(() => Promise.reject(new NotReplayableError(11428, ['no laps'])));

    await getReplayTimeline(11428);

    expect(lines()).toEqual([expect.objectContaining({ outcome: 'unavailable' })]);
  });

  it('logs an error and still reports the build as failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    build(() => Promise.reject(new Error('OpenF1 responded 503')));

    expect(await getReplayTimeline(11428)).toEqual({ ok: false, reason: 'failed' });
    expect(lines()).toEqual([expect.objectContaining({ outcome: 'error', requests: 2 })]);
  });
});
