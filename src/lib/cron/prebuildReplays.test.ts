// @vitest-environment node
import { prebuildReplays } from './prebuildReplays';

const origin = 'https://replay.example';

/* A fake clock that sleeping and each request move on */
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

/* Answers per session key: status, whether a cache served it, and how long it took */
const server = (
  answers: Record<number, { status?: number; cache?: string; ms?: number }>,
  advance: (ms: number) => void
) =>
  vi.fn<typeof fetch>(async input => {
    const key = Number(String(input).split('/').at(-1));
    const { status = 200, cache, ms = 20_000 } = answers[key] ?? {};
    advance(cache ? 50 : ms);
    return new Response('{}', { status, headers: cache ? { 'x-vercel-cache': cache } : {} });
  });

describe('prebuildReplays', () => {
  it('requests each race in turn, newest first, sorting the answers', async () => {
    const { now, sleep, advance } = clock();
    const fetchMock = server(
      { 3: { cache: 'HIT' }, 4: { status: 409 }, 5: { status: 404, cache: 'HIT' } },
      advance
    );
    const summary = await prebuildReplays({
      sessionKeys: [1, 3, 4, 5],
      origin,
      deadline: 290_000,
      fetch: fetchMock,
      now,
      sleep
    });

    expect(summary).toEqual({ built: [1], cached: [3], skipped: [4, 5] });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${origin}/api/replays/1`,
      `${origin}/api/replays/3`,
      `${origin}/api/replays/4`,
      `${origin}/api/replays/5`
    ]);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ cache: 'no-store' });
  });

  it('waits 40 s before the first request and between cold builds, not after cached ones', async () => {
    const { now, sleep, advance } = clock();
    const fetchMock = server({ 2: { cache: 'HIT' } }, advance);
    await prebuildReplays({
      sessionKeys: [1, 2, 3],
      origin,
      deadline: 290_000,
      fetch: fetchMock,
      now,
      sleep
    });

    // 40 s for the season lookup; race 1 took 20 s, so 20 s more before race 2; race 2 was
    // cached, so race 3 needn't wait
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 20_000]);
  });

  it('waits after a stale answer too: it rebuilds in the background', async () => {
    const { now, sleep, advance } = clock();
    const fetchMock = server({ 1: { cache: 'STALE' } }, advance);
    const summary = await prebuildReplays({
      sessionKeys: [1, 2],
      origin,
      deadline: 290_000,
      fetch: fetchMock,
      now,
      sleep
    });

    // Race 1 answered in 50 ms, so race 2 waits out the rest of the 40 s
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 39_950]);
    expect(summary).toEqual({ built: [1, 2], cached: [], skipped: [] });
  });

  it('stops before the deadline, leaving time for a slow build', async () => {
    const { now, sleep, advance } = clock();
    const keys = Array.from({ length: 20 }, (_, index) => 100 + index);
    const summary = await prebuildReplays({
      sessionKeys: keys,
      origin,
      deadline: 290_000,
      fetch: server({}, advance),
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
      origin,
      deadline: 290_000,
      fetch: server({ 2: { status: 503 } }, advance),
      now,
      sleep
    });

    expect(summary).toEqual({ built: [1, 3], cached: [], skipped: [], failed: [2] });
  });

  it('stops after 3 failures in a row, which looks like an outage', async () => {
    const { now, sleep, advance } = clock();
    const fetchMock = server(
      { 2: { status: 503 }, 3: { status: 500 }, 4: { status: 503 } },
      advance
    );
    const summary = await prebuildReplays({
      sessionKeys: [1, 2, 3, 4, 5],
      origin,
      deadline: 290_000,
      fetch: fetchMock,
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
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('counts only failures in a row: a success or a 409 between them starts again', async () => {
    const { now, sleep, advance } = clock();
    const summary = await prebuildReplays({
      sessionKeys: [1, 2, 3, 4, 5, 6, 7, 8],
      origin,
      deadline: 1_000_000,
      fetch: server(
        {
          1: { status: 503 },
          2: { status: 503 },
          3: { status: 409 },
          4: { status: 503 },
          5: { status: 503 },
          7: { status: 503 },
          8: { status: 503 }
        },
        advance
      ),
      now,
      sleep
    });

    expect(summary).toEqual({
      built: [6],
      cached: [],
      skipped: [3],
      failed: [1, 2, 4, 5, 7, 8]
    });
  });

  it('starts the count again after a cached answer or a 404', async () => {
    const { now, sleep, advance } = clock();
    const fetchMock = server(
      {
        1: { status: 503 },
        2: { status: 503 },
        3: { cache: 'HIT' },
        4: { status: 503 },
        5: { status: 503 },
        6: { status: 404 },
        7: { status: 503 },
        8: { status: 503 }
      },
      advance
    );
    const summary = await prebuildReplays({
      sessionKeys: [1, 2, 3, 4, 5, 6, 7, 8, 9],
      origin,
      deadline: 1_000_000,
      fetch: fetchMock,
      now,
      sleep
    });

    expect(summary).toEqual({
      built: [9],
      cached: [3],
      skipped: [6],
      failed: [1, 2, 4, 5, 7, 8]
    });
    expect(fetchMock).toHaveBeenCalledTimes(9);
  });

  it('treats any other error status as a failure, and ends without stopping on 2 at the end', async () => {
    const { now, sleep, advance } = clock();
    const summary = await prebuildReplays({
      sessionKeys: [1, 2, 3],
      origin,
      deadline: 1_000_000,
      fetch: server({ 2: { status: 429 }, 3: { status: 502 } }, advance),
      now,
      sleep
    });

    expect(summary).toEqual({ built: [1], cached: [], skipped: [], failed: [2, 3] });
  });

  it('still waits the gap after a failed race: it may have spent OpenF1 requests', async () => {
    const { now, sleep, advance } = clock();
    await prebuildReplays({
      sessionKeys: [1, 2],
      origin,
      deadline: 1_000_000,
      fetch: server({ 1: { status: 503, ms: 5_000 } }, advance),
      now,
      sleep
    });

    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([40_000, 35_000]);
  });

  it('keeps the failed races when it runs out of time', async () => {
    const { now, sleep, advance } = clock();
    const summary = await prebuildReplays({
      sessionKeys: [1, 2, 3, 4, 5, 6, 7],
      origin,
      deadline: 290_000,
      fetch: server({ 2: { status: 503 }, 4: { status: 503 } }, advance),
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

  it('lists earlier failures too when a request then fails to complete', async () => {
    const { now, sleep, advance } = clock();
    const answers = server({ 1: { status: 503 } }, advance);
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      if (String(input).endsWith('/2')) throw new TypeError('fetch failed');
      return answers(input, init);
    });
    const summary = await prebuildReplays({
      sessionKeys: [1, 2, 3],
      origin,
      deadline: 1_000_000,
      fetch: fetchMock,
      now,
      sleep
    });

    expect(summary).toEqual({
      built: [],
      cached: [],
      skipped: [],
      failed: [1, 2],
      stopped: 'failure'
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('stops at once when a request fails to complete', async () => {
    const { now, sleep } = clock();
    const offline = await prebuildReplays({
      sessionKeys: [1, 2],
      origin,
      deadline: 290_000,
      fetch: vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed')),
      now,
      sleep
    });

    expect(offline).toMatchObject({ failed: [1], stopped: 'failure' });
  });
});
