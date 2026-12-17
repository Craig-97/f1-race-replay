// @vitest-environment node
import { cacheLife, cacheTag } from 'next/cache';
import { openingLapExcerpt } from '~/lib/replay';
import { getOpeningLap } from './openingLap';
import { getReplayTimeline } from './replay';
import { getRaceBySessionKey } from './season';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';
import { makeRace } from '~/test/races';

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('./replay', () => ({ getReplayTimeline: vi.fn() }));
vi.mock('./season', () => ({ getRaceBySessionKey: vi.fn() }));

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-17T12:00:00Z');
const endedDaysAgo = (days: number) => new Date(NOW - days * DAY_MS).toISOString();

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  vi.mocked(getRaceBySessionKey).mockResolvedValue(makeRace({ endsAt: endedDaysAgo(30) }));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getOpeningLap', () => {
  it('fails with a new error when the race lookup it reads fails, caching nothing', async () => {
    vi.mocked(getReplayTimeline).mockResolvedValue({
      ok: true,
      timeline: sampleTimeline,
      partial: false
    });
    const cause = new Error('OpenF1 responded 503');
    vi.mocked(getRaceBySessionKey).mockRejectedValueOnce(cause);

    await expect(getOpeningLap(42)).rejects.toMatchObject({
      message: 'Opening lap 42: race failed',
      cause
    });
    expect(vi.mocked(cacheLife)).not.toHaveBeenCalled();
  });

  it('cuts the opening lap from a built timeline and keeps it for good', async () => {
    vi.mocked(getReplayTimeline).mockResolvedValue({
      ok: true,
      timeline: sampleTimeline,
      partial: false
    });

    expect(await getOpeningLap(42)).toEqual(openingLapExcerpt(sampleTimeline));
    expect(vi.mocked(getReplayTimeline)).toHaveBeenCalledWith(42);
    expect(vi.mocked(cacheTag)).toHaveBeenCalledWith('replay-42');
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('max');
  });

  it('keeps the excerpt for hours when its timeline was built without pit stops or weather', async () => {
    vi.mocked(getReplayTimeline).mockResolvedValue({
      ok: true,
      timeline: sampleTimeline,
      partial: true
    });

    expect(await getOpeningLap(42)).toEqual(openingLapExcerpt(sampleTimeline));
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('hours');
    expect(vi.mocked(cacheLife)).not.toHaveBeenCalledWith('max');
  });

  // The timeline is rebuilt for hours while the result may change; a day-old copy of a settling
  // build may still be served a day after that
  it.each([
    { days: 1, lifetime: 'hours' },
    { days: 3.5, lifetime: 'hours' },
    { days: 4.5, lifetime: 'max' }
  ])(
    'keeps the excerpt of a race that ended $days days ago for $lifetime',
    async ({ days, lifetime }) => {
      vi.mocked(getRaceBySessionKey).mockResolvedValue(makeRace({ endsAt: endedDaysAgo(days) }));
      vi.mocked(getReplayTimeline).mockResolvedValue({
        ok: true,
        timeline: sampleTimeline,
        partial: false
      });

      expect(await getOpeningLap(42)).toEqual(openingLapExcerpt(sampleTimeline));
      expect(vi.mocked(getRaceBySessionKey)).toHaveBeenCalledWith(42);
      expect(vi.mocked(cacheLife)).toHaveBeenCalledExactlyOnceWith(lifetime);
    }
  );

  it('keeps the excerpt for hours when the race lookup finds nothing', async () => {
    vi.mocked(getRaceBySessionKey).mockResolvedValue(null);
    vi.mocked(getReplayTimeline).mockResolvedValue({
      ok: true,
      timeline: sampleTimeline,
      partial: false
    });

    await getOpeningLap(42);
    expect(vi.mocked(cacheLife)).toHaveBeenCalledExactlyOnceWith('hours');
  });

  // A day past the three days a result may change: the oldest timeline copy is then final too
  it.each([
    { endsAt: NOW - 4 * DAY_MS + 1, lifetime: 'hours' },
    { endsAt: NOW - 4 * DAY_MS, lifetime: 'max' }
  ])('switches to good at the settling edge ($lifetime)', async ({ endsAt, lifetime }) => {
    vi.mocked(getRaceBySessionKey).mockResolvedValue(
      makeRace({ endsAt: new Date(endsAt).toISOString() })
    );
    vi.mocked(getReplayTimeline).mockResolvedValue({
      ok: true,
      timeline: sampleTimeline,
      partial: false
    });

    await getOpeningLap(42);
    expect(vi.mocked(cacheLife)).toHaveBeenCalledExactlyOnceWith(lifetime);
  });

  it('keeps a partial excerpt of a settling race for hours, set once', async () => {
    vi.mocked(getRaceBySessionKey).mockResolvedValue(makeRace({ endsAt: endedDaysAgo(1) }));
    vi.mocked(getReplayTimeline).mockResolvedValue({
      ok: true,
      timeline: sampleTimeline,
      partial: true
    });

    expect(await getOpeningLap(42)).toEqual(openingLapExcerpt(sampleTimeline));
    expect(vi.mocked(cacheLife)).toHaveBeenCalledExactlyOnceWith('hours');
  });

  it.each(['not-found', 'not-finished', 'unavailable', 'failed'] as const)(
    'is null for an hour when the timeline is %s',
    async reason => {
      vi.mocked(getReplayTimeline).mockResolvedValue({ ok: false, reason });

      expect(await getOpeningLap(42)).toBeNull();
      expect(vi.mocked(cacheLife)).toHaveBeenCalledExactlyOnceWith('hours');
      expect(vi.mocked(cacheTag)).toHaveBeenCalledWith('replay-42');
      // No race lookup is needed to cache a missing timeline
      expect(vi.mocked(getRaceBySessionKey)).not.toHaveBeenCalled();
    }
  );
});
