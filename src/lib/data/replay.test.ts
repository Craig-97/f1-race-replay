// @vitest-environment node
import { cacheLife } from 'next/cache';
import { getSession, Session } from '~/lib/openf1';
import { NotReplayableError, ReplayTimeline } from '~/lib/replay';
import { Race } from '~/lib/season';
import { assembleTimeline } from './assembleTimeline';
import { getReplayTimeline } from './replay';
import { getSeason } from './season';

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('~/lib/openf1', () => ({ getSession: vi.fn() }));
vi.mock('./season', () => ({ getSeason: vi.fn() }));
vi.mock('./assembleTimeline', () => ({ assembleTimeline: vi.fn() }));

const days = (n: number) => n * 24 * 60 * 60 * 1000;
const now = Date.parse('2026-12-03T12:00:00Z');
const timeline = { version: 1, sessionKey: 11428 } as ReplayTimeline;

const race = (sessionKey: number, { status = 'finished', endedAgo = days(4) } = {}) =>
  ({
    sessionKey,
    status,
    startsAt: new Date(now - endedAgo - days(0.1)).toISOString(),
    endsAt: new Date(now - endedAgo).toISOString()
  }) as Race;

const season = (races: Race[]) => {
  vi.mocked(getSeason).mockResolvedValue(races);
  vi.mocked(getSession).mockImplementation(async ({ sessionKey }) =>
    races.some(r => r.sessionKey === sessionKey)
      ? ({ sessionKey, startTime: Date.parse('2026-11-29T16:00:00Z') } as Session)
      : undefined
  );
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  vi.clearAllMocks();
  vi.mocked(assembleTimeline).mockResolvedValue(timeline);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getReplayTimeline', () => {
  it('builds a finished race, requiring fresh location data only in its first 3 days', async () => {
    season([race(11428), race(11430, { endedAgo: days(1) })]);

    expect(await getReplayTimeline(11428)).toEqual({ ok: true, timeline });
    expect(vi.mocked(assembleTimeline)).toHaveBeenLastCalledWith(
      expect.objectContaining({ sessionKey: 11428, requireFreshLocation: false })
    );
    await getReplayTimeline(11430);
    expect(vi.mocked(assembleTimeline)).toHaveBeenLastCalledWith(
      expect.objectContaining({ sessionKey: 11430, requireFreshLocation: true })
    );
  });

  it('is not-found for a session OpenF1 doesn’t know or that isn’t a race', async () => {
    season([race(11428)]);
    vi.mocked(getSession).mockResolvedValueOnce({ sessionKey: 11427, startTime: 0 } as Session);

    expect(await getReplayTimeline(99)).toEqual({ ok: false, reason: 'not-found' });
    expect(await getReplayTimeline(11427)).toEqual({ ok: false, reason: 'not-found' });
    expect(vi.mocked(assembleTimeline)).not.toHaveBeenCalled();
  });

  it('is not-finished for a race that hasn’t finished', async () => {
    season([race(11436, { status: 'upcoming' }), race(11430, { status: 'pending' })]);

    expect(await getReplayTimeline(11436)).toEqual({ ok: false, reason: 'not-finished' });
    expect(await getReplayTimeline(11430)).toEqual({ ok: false, reason: 'not-finished' });
    expect(vi.mocked(assembleTimeline)).not.toHaveBeenCalled();
  });

  it('is unavailable when the data is incomplete, kept for a few minutes', async () => {
    season([race(11428)]);
    vi.mocked(assembleTimeline).mockRejectedValueOnce(
      new NotReplayableError(11428, ['car 1: laps up to 3 of 57'])
    );

    expect(await getReplayTimeline(11428)).toEqual({ ok: false, reason: 'unavailable' });
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('minutes');
  });

  it('has failed (nothing kept) when OpenF1 fails or is too slow', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    season([race(11428)]);
    vi.mocked(assembleTimeline).mockRejectedValueOnce(new Error('OpenF1 responded 429'));

    expect(await getReplayTimeline(11428)).toEqual({ ok: false, reason: 'failed' });
    expect(logged).toHaveBeenCalledOnce();
  });

  it('keeps a built timeline for good', async () => {
    season([race(11428)]);

    await getReplayTimeline(11428);
    expect(vi.mocked(cacheLife)).toHaveBeenLastCalledWith('max');
  });
});
