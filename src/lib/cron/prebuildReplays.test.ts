// @vitest-environment node
import { getReplayTimeline, ReplayResult } from '~/lib/data';
import { openF1RequestCount } from '~/lib/openf1';
import { ReplayTimeline } from '~/lib/replay';
import { prebuildReplays } from './prebuildReplays';

vi.mock('~/lib/data', () => ({ getReplayTimeline: vi.fn() }));
vi.mock('~/lib/openf1', () => ({ openF1RequestCount: vi.fn() }));

/* A fake clock that sleeping and each replay move on */
const clock = () => {
  let time = 0;
  return {
    now: () => time,
    sleep: vi.fn(async (ms: number) => {
      time += ms;
    }),
    advance: (ms: number) => {
      time += ms;
    }
  };
};

type Reason = Exclude<ReplayResult, { ok: true }>['reason'];

const built: ReplayResult = { ok: true, timeline: {} as ReplayTimeline, partial: false };

/*
 * Answers per session key: why there's no replay (none: there is one), how many OpenF1 requests
 * it sent (none: served from the cache), how long it took, and when its cache entry was made and
 * goes stale. A race not listed is a cold build: 14 requests in 20 s.
 */
interface Answer {
  reason?: Reason;
  requests?: number;
  ms?: number;
  builtAt?: number;
  staleAt?: number;
}

const replays = (answers: Record<number, Answer>, advance: (ms: number) => void) =>
  vi.fn(async (sessionKey: number) => {
    const {
      reason,
      requests = 14,
      ms = requests > 0 ? 20_000 : 50,
      builtAt,
      staleAt
    } = answers[sessionKey] ?? {};
    advance(ms);
    const result = (
      reason ? { ok: false, reason, builtAt, staleAt } : { ...built, builtAt, staleAt }
    ) as ReplayResult;
    return { result, requests };
  });

const cached = { requests: 0 };

describe('prebuildReplays', () => {
  it('builds each race in turn, newest first, sorting the answers', async () => {
    const { now, sleep, advance } = clock();
    const replay = replays(
      {
        3: cached,
        4: { reason: 'unavailable' },
        5: { reason: 'not-found', requests: 0 },
        6: { reason: 'not-finished', requests: 0 }
      },
      advance
    );
    const summary = await prebuildReplays({
      sessionKeys: [1, 3, 4, 5, 6],
      deadline: 290_000,
      replay,
      now,
      sleep
    });

    expect(summary).toEqual({ built: [1], cached: [3], skipped: [4, 5, 6] });
    expect(replay.mock.calls.map(([key]) => key)).toEqual([1, 3, 4, 5, 6]);
  });

  it('waits 40 s before the first replay and between cold builds, not after cached ones', async () => {
    const { now, sleep, advance } = clock();
    await prebuildReplays({
      sessionKeys: [1, 2, 3],
      deadline: 290_000,
      replay: replays({ 2: cached }, advance),
      now,
      sleep
    });

    // 40 s for the season lookup; race 1 took 20 s, so 20 s more before race 2; race 2 was
    // cached, so race 3 needn't wait
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 20_000]);
  });

  it('waits after a race found unbuildable only if that asked OpenF1', async () => {
    const { now, sleep, advance } = clock();
    await prebuildReplays({
      sessionKeys: [1, 2, 3],
      deadline: 1_000_000,
      replay: replays(
        {
          // Kept from an earlier check: no request, no wait
          1: { reason: 'unavailable', requests: 0 },
          // Checked now, in 5 s: the next waits the other 35 s
          2: { reason: 'unavailable', ms: 5_000 }
        },
        advance
      ),
      now,
      sleep
    });

    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 35_000]);
  });

  describe('a cached entry served stale', () => {
    // Read at 40 s on the fake clock: one stale since 10 s, one fresh for another day
    const stale = { requests: 0, staleAt: 10_000 };
    const fresh = { requests: 0, staleAt: 40_000 + 86_400_000 };

    it('counts as built and waits the gap: it rebuilds in the background', async () => {
      const { now, sleep, advance } = clock();
      const summary = await prebuildReplays({
        sessionKeys: [1, 2, 3],
        deadline: 1_000_000,
        replay: replays({ 1: stale, 2: fresh, 3: fresh }, advance),
        now,
        sleep
      });

      expect(summary).toEqual({ built: [1], cached: [2, 3], skipped: [] });
      // Race 1 answered in 50 ms, so race 2 waits out the rest of the 40 s; race 3 doesn't
      expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 39_950]);
    });

    it('spaces several stale races out instead of starting their rebuilds at once', async () => {
      const { now, sleep, advance } = clock();
      await prebuildReplays({
        sessionKeys: [1, 2, 3],
        deadline: 1_000_000,
        replay: replays({ 1: stale, 2: stale, 3: stale }, advance),
        now,
        sleep
      });

      expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 39_950, 39_950]);
    });

    it('waits after a stale unavailable answer too, still skipping it', async () => {
      const { now, sleep, advance } = clock();
      const summary = await prebuildReplays({
        sessionKeys: [1, 2],
        deadline: 1_000_000,
        replay: replays({ 1: { ...stale, reason: 'unavailable' }, 2: fresh }, advance),
        now,
        sleep
      });

      expect(summary).toEqual({ built: [], cached: [2], skipped: [1] });
      expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 39_950]);
    });

    it('counts an entry going stale at the moment it is read as stale', async () => {
      const { now, sleep, advance } = clock();
      const summary = await prebuildReplays({
        sessionKeys: [1],
        deadline: 1_000_000,
        replay: replays({ 1: { requests: 0, staleAt: 40_000 } }, advance),
        now,
        sleep
      });

      expect(summary.built).toEqual([1]);
    });
  });

  // A background rebuild of race 1 still sending requests while race 2 is read from the cache
  describe('requests from an earlier race’s background rebuild', () => {
    const stale = { requests: 0, builtAt: -86_400_000, staleAt: 10_000 };
    const freshDuringRebuild = { requests: 3, ms: 50, builtAt: 5_000, staleAt: 86_400_000 };

    it('leave a race read from the cache counted as cached, still waiting the gap', async () => {
      const { now, sleep, advance } = clock();
      const summary = await prebuildReplays({
        sessionKeys: [1, 2, 3],
        deadline: 1_000_000,
        replay: replays({ 1: stale, 2: freshDuringRebuild, 3: cached }, advance),
        now,
        sleep
      });

      expect(summary).toEqual({ built: [1], cached: [2, 3], skipped: [] });
      // Race 3 waits too: the requests during race 2 cost OpenF1 all the same
      expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 39_950, 39_950]);
    });

    it('still count a race built by its read as built', async () => {
      const { now, sleep, advance } = clock();
      const summary = await prebuildReplays({
        sessionKeys: [1, 2],
        deadline: 1_000_000,
        // Race 2 is read at 80 s and built then
        replay: replays({ 1: stale, 2: { builtAt: 80_000, staleAt: 86_400_000 } }, advance),
        now,
        sleep
      });

      expect(summary).toEqual({ built: [1, 2], cached: [], skipped: [] });
    });
  });

  it('stops before the deadline, leaving time for a slow build', async () => {
    const { now, sleep, advance } = clock();
    const keys = Array.from({ length: 20 }, (_, index) => 100 + index);
    const summary = await prebuildReplays({
      sessionKeys: keys,
      deadline: 290_000,
      replay: replays({}, advance),
      now,
      sleep
    });

    // Cold builds start at 40, 80, 120, 160 and 200 s; at 240 s only 50 s would be left
    expect(summary.built).toEqual(keys.slice(0, 5));
    expect(summary.stopped).toBe('time');
  });

  it('skips a failing race and carries on with the older ones', async () => {
    const { now, sleep, advance } = clock();
    const summary = await prebuildReplays({
      sessionKeys: [1, 2, 3],
      deadline: 290_000,
      replay: replays({ 2: { reason: 'failed' } }, advance),
      now,
      sleep
    });

    expect(summary).toEqual({ built: [1, 3], cached: [], skipped: [], failed: [2] });
  });

  it('stops after 3 failures in a row, which looks like an outage', async () => {
    const { now, sleep, advance } = clock();
    const replay = replays(
      { 2: { reason: 'failed' }, 3: { reason: 'failed' }, 4: { reason: 'failed' } },
      advance
    );
    const summary = await prebuildReplays({
      sessionKeys: [1, 2, 3, 4, 5],
      deadline: 290_000,
      replay,
      now,
      sleep
    });

    expect(summary).toEqual({
      built: [1],
      cached: [],
      skipped: [],
      failed: [2, 3, 4],
      stopped: 'failure'
    });
    expect(replay).toHaveBeenCalledTimes(4);
  });

  it('counts only failures in a row: a success or a skip between them starts again', async () => {
    const { now, sleep, advance } = clock();
    const failed = { reason: 'failed' as const };
    const summary = await prebuildReplays({
      sessionKeys: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      deadline: 10_000_000,
      replay: replays(
        {
          1: failed,
          2: failed,
          3: { reason: 'unavailable' },
          4: failed,
          5: failed,
          7: failed,
          8: failed,
          9: cached,
          10: failed,
          11: failed
        },
        advance
      ),
      now,
      sleep
    });

    expect(summary).toEqual({
      built: [6],
      cached: [9],
      skipped: [3],
      failed: [1, 2, 4, 5, 7, 8, 10, 11]
    });
  });

  it('still waits the gap after a failed race: it may have spent OpenF1 requests', async () => {
    const { now, sleep, advance } = clock();
    await prebuildReplays({
      sessionKeys: [1, 2],
      deadline: 1_000_000,
      replay: replays({ 1: { reason: 'failed', ms: 5_000 } }, advance),
      now,
      sleep
    });

    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 35_000]);
  });

  it('keeps the failed races when it runs out of time', async () => {
    const { now, sleep, advance } = clock();
    const summary = await prebuildReplays({
      sessionKeys: [1, 2, 3, 4, 5, 6, 7],
      deadline: 290_000,
      replay: replays({ 2: { reason: 'failed' }, 4: { reason: 'failed' } }, advance),
      now,
      sleep
    });

    expect(summary).toEqual({
      built: [1, 3, 5],
      cached: [],
      skipped: [],
      failed: [2, 4],
      stopped: 'time'
    });
  });

  describe('a replay still running at the deadline', () => {
    afterEach(() => vi.useRealTimers());

    it('fails and stops the run, listing earlier failures too', async () => {
      vi.useFakeTimers();
      const { now, sleep, advance } = clock();
      const answer = replays({ 1: { reason: 'failed' } }, advance);
      // Race 2 never settles
      const replay = vi.fn((sessionKey: number) =>
        sessionKey === 2 ? new Promise<never>(() => undefined) : answer(sessionKey)
      );

      const run = prebuildReplays({
        sessionKeys: [1, 2, 3],
        deadline: 290_000,
        replay,
        now,
        sleep
      });
      // Race 1 runs from 40 to 60 s; race 2 starts 40 s after it, at 80 s, with 210 s left
      await vi.advanceTimersByTimeAsync(209_999);
      let done = false;
      void run.then(() => (done = true));
      await Promise.resolve();
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);

      expect(await run).toEqual({
        built: [],
        cached: [],
        skipped: [],
        failed: [1, 2],
        stopped: 'failure'
      });
      expect(replay).toHaveBeenCalledTimes(2);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('leaves no timer behind once a replay settles in time', async () => {
      vi.useFakeTimers();
      const { now, sleep, advance } = clock();

      await prebuildReplays({
        sessionKeys: [1],
        deadline: 290_000,
        replay: replays({}, advance),
        now,
        sleep
      });

      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('through the data layer', () => {
    beforeEach(() => vi.clearAllMocks());

    /* The process has sent `before` OpenF1 requests, then `after` once the replay is back */
    const requests = (before: number, after: number) =>
      vi.mocked(openF1RequestCount).mockReturnValueOnce(before).mockReturnValueOnce(after);

    it('counts a replay that sent OpenF1 requests as built', async () => {
      const { now, sleep } = clock();
      vi.mocked(getReplayTimeline).mockResolvedValue(built);
      requests(100, 114);

      const summary = await prebuildReplays({ sessionKeys: [1], deadline: 290_000, now, sleep });

      expect(getReplayTimeline).toHaveBeenCalledExactlyOnceWith(1);
      expect(summary).toEqual({ built: [1], cached: [], skipped: [] });
    });

    it('counts a stale one that sent none before answering as built', async () => {
      const { now, sleep } = clock();
      // Read at 40 s on the fake clock, stale since 1 s
      vi.mocked(getReplayTimeline).mockResolvedValue({ ...built, staleAt: 1_000 });
      requests(100, 100);
      requests(100, 100);

      const summary = await prebuildReplays({ sessionKeys: [1, 2], deadline: 290_000, now, sleep });

      expect(summary).toEqual({ built: [1, 2], cached: [], skipped: [] });
      expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 40_000]);
    });

    it('counts one that sent none as cached, without waiting after it', async () => {
      const { now, sleep } = clock();
      vi.mocked(getReplayTimeline).mockResolvedValue(built);
      requests(100, 100);
      requests(100, 100);

      const summary = await prebuildReplays({ sessionKeys: [1, 2], deadline: 290_000, now, sleep });

      expect(summary).toEqual({ built: [], cached: [1, 2], skipped: [] });
      // Only the first wait, for the season lookup
      expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000]);
    });

    it('sends no HTTP request of its own, to our origin or anywhere', async () => {
      const fetchMock = vi.fn<typeof fetch>();
      vi.stubGlobal('fetch', fetchMock);
      try {
        const { now, sleep } = clock();
        vi.mocked(getReplayTimeline).mockResolvedValue(built);
        vi.mocked(openF1RequestCount).mockReturnValue(0);

        await prebuildReplays({ sessionKeys: [1, 2, 3], deadline: 290_000, now, sleep });

        expect(fetchMock).not.toHaveBeenCalled();
        expect(vi.mocked(getReplayTimeline).mock.calls).toEqual([[1], [2], [3]]);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('does nothing for an empty list of races', async () => {
      const { now, sleep } = clock();

      const summary = await prebuildReplays({ sessionKeys: [], deadline: 290_000, now, sleep });

      expect(summary).toEqual({ built: [], cached: [], skipped: [] });
      expect(getReplayTimeline).not.toHaveBeenCalled();
      expect(sleep).not.toHaveBeenCalled();
    });

    it('sorts the reasons a replay isn’t there', async () => {
      const { now, sleep } = clock();
      const answers: Record<number, ReplayResult> = {
        1: { ok: false, reason: 'unavailable' },
        2: { ok: false, reason: 'failed' }
      };
      vi.mocked(getReplayTimeline).mockImplementation(async key => answers[key]);
      vi.mocked(openF1RequestCount).mockReturnValue(0);

      const summary = await prebuildReplays({ sessionKeys: [1, 2], deadline: 290_000, now, sleep });

      expect(summary).toEqual({ built: [], cached: [], skipped: [1], failed: [2] });
    });
  });
});
