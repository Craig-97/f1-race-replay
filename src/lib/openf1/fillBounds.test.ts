// @vitest-environment node
import { createOpenF1Fetch } from './client';
import { OpenF1Error } from './error';
import position from './fixtures/position.json';
import { measureOpenF1Usage, outsideRetryBudget } from './usage';

/* How a fill bounds its requests: a shared retry budget, cancelling when it ends, a deadline */

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, ...init });

const noWait = () => Promise.resolve();
const unavailable = () => json({}, { status: 503 });

/* The `OpenF1 usage` lines logged so far, parsed */
const usageLines = (spy: ReturnType<typeof vi.spyOn>) =>
  (spy.mock.calls as unknown[][])
    .filter(call => call[0] === 'OpenF1 usage')
    .map(call => JSON.parse(call[1] as string) as Record<string, unknown>);

// The app's throttle, held on globalThis: a test that replaces it puts it back
const holder = globalThis as { openf1Schedule?: unknown };
const appSchedule = holder.openf1Schedule;
const restoreSchedule = () => {
  if (appSchedule === undefined) delete holder.openf1Schedule;
  else holder.openf1Schedule = appSchedule;
};

const fill = <T>(
  work: () => Promise<T>,
  options: { retryBudget?: number; deadline?: number } = {}
) => measureOpenF1Usage(work, { scope: 'timeline', key: 1, ...options });

describe('a fill’s request bounds', () => {
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    restoreSchedule();
  });

  describe('retry budget', () => {
    it('shares 12 retries between every request of a fill', async () => {
      const fetchMock = vi.fn<typeof fetch>(async () => unavailable());
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, sleep: noWait, minGap: 0 });

      const outcome = await fill(() =>
        Promise.allSettled(
          [1, 2, 3, 4, 5].map(key => openf1Fetch('position', { session_key: key }))
        )
      );

      // Five first tries and twelve retries, where five requests on their own would send 20
      expect(fetchMock).toHaveBeenCalledTimes(17);
      expect(outcome.every(result => result.status === 'rejected')).toBe(true);
      expect(usageLines(log)).toEqual([
        expect.objectContaining({ outcome: 'ok', requests: 17, retries: 12 })
      ]);
    });

    it('spends none on a 429, which only says when to come back', async () => {
      const fetchMock = vi.fn<typeof fetch>();
      for (let i = 0; i < 4; i++) {
        fetchMock.mockResolvedValueOnce(
          json({ detail: 'slow down' }, { status: 429, headers: { 'retry-after': '1' } })
        );
      }
      fetchMock.mockResolvedValueOnce(unavailable()).mockResolvedValue(json(position));
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, sleep: noWait, minGap: 0 });

      const rows = await fill(
        async () => {
          // Four 429s (the most one request tries): none of the budget
          await openf1Fetch('position', { session_key: 1 }).catch(() => undefined);
          // A 503 spends the one retry there is
          return openf1Fetch('position', { session_key: 2 });
        },
        { retryBudget: 1 }
      );

      expect(rows).toHaveLength(3);
      expect(fetchMock).toHaveBeenCalledTimes(6);
    });

    it('still retries one request at most 3 times', async () => {
      const fetchMock = vi.fn<typeof fetch>(async () => unavailable());
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, sleep: noWait, minGap: 0 });

      const error = await fill(() => openf1Fetch('position', { session_key: 1 })).catch(e => e);

      expect(error).toBeInstanceOf(OpenF1Error);
      expect(error.status).toBe(503);
      expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    it('fails a network error at once when the budget is spent', async () => {
      const fetchMock = vi.fn<typeof fetch>(async () => {
        throw new TypeError('fetch failed');
      });
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, sleep: noWait, minGap: 0 });

      const error = await fill(() => openf1Fetch('position', { session_key: 1 }), {
        retryBudget: 0
      }).catch(e => e);

      expect(error).toBeInstanceOf(OpenF1Error);
      expect(error.message).toMatch(/request failed/);
      expect(fetchMock).toHaveBeenCalledOnce();
    });

    it('gives each fill, nested or not, a budget of its own', async () => {
      const fetchMock = vi.fn<typeof fetch>(async () => unavailable());
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, sleep: noWait, minGap: 0 });

      await fill(
        async () => {
          await openf1Fetch('position', { session_key: 1 }).catch(() => undefined);
          await measureOpenF1Usage(
            () => openf1Fetch('position', { session_key: 2 }).catch(() => undefined),
            { scope: 'season', key: 2025, retryBudget: 1 }
          );
          await openf1Fetch('position', { session_key: 3 }).catch(() => undefined);
        },
        { retryBudget: 4 }
      );

      expect(
        usageLines(log).map(({ scope, requests, retries }) => ({ scope, requests, retries }))
      ).toEqual([
        { scope: 'season', requests: 2, retries: 1 },
        // 3 retries for the first, 1 left for the last
        { scope: 'timeline', requests: 6, retries: 4 }
      ]);
    });

    it('needs no budget for a fill that succeeds first time', async () => {
      const fetchMock = vi.fn<typeof fetch>(async () => json(position));
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });

      const rows = await fill(
        () =>
          Promise.all(
            Array.from({ length: 20 }, (_, key) => openf1Fetch('position', { session_key: key }))
          ),
        { retryBudget: 0 }
      );

      expect(rows).toHaveLength(20);
    });
  });

  describe('when the fill ends', () => {
    it('never sends its queued requests and leaves other fills’ alone', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
      const sent: number[] = [];
      const fetchMock = vi.fn<typeof fetch>(async input => {
        const key = Number(new URL(String(input)).searchParams.get('session_key'));
        sent.push(key);
        return key === 1 ? json({}, { status: 400 }) : json(position);
      });
      // One at a time and 350 ms apart: key 1 fails while the rest wait in the queue
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, concurrency: 1, minGap: 350 });

      const failing = fill(() =>
        Promise.all([1, 2, 3].map(key => openf1Fetch('position', { session_key: key })))
      );
      const other = measureOpenF1Usage(() => openf1Fetch('position', { session_key: 9 }), {
        scope: 'season',
        key: 2025
      });

      const failed = failing.catch(e => e);
      await vi.advanceTimersByTimeAsync(10_000);

      expect(await failed).toMatchObject({ status: 400 });
      await expect(other).resolves.toHaveLength(3);
      expect(sent).toEqual([1, 9]);
    });

    it('aborts its requests in flight', async () => {
      let signal: AbortSignal | undefined;
      const fetchMock = vi.fn<typeof fetch>((input, init) => {
        if (String(input).includes('session_key=1'))
          return Promise.resolve(json({}, { status: 400 }));
        signal = init?.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) =>
          signal?.addEventListener('abort', () => reject(signal?.reason))
        );
      });
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });
      let slow: Promise<unknown> | undefined;

      await fill(() => {
        slow = openf1Fetch('position', { session_key: 2 });
        return openf1Fetch('position', { session_key: 1 });
      }).catch(() => undefined);

      expect(signal?.aborted).toBe(true);
      await expect(slow).rejects.toThrow(OpenF1Error);
      await expect(slow).rejects.toThrow(/cancelled/);
      // The line is written as the fill ends, before the aborted request settles
      expect(usageLines(log)).toEqual([expect.objectContaining({ outcome: 'error', requests: 1 })]);
    });

    it('stops waiting to retry', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
      const fetchMock = vi.fn<typeof fetch>(async input =>
        String(input).includes('session_key=1')
          ? json({}, { status: 400 })
          : json({ detail: 'slow down' }, { status: 429, headers: { 'retry-after': '60' } })
      );
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });
      let waiting: Promise<unknown> | undefined;

      const failing = fill(async () => {
        waiting = openf1Fetch('position', { session_key: 2 });
        await vi.advanceTimersByTimeAsync(1_000);
        return openf1Fetch('position', { session_key: 1 });
      });
      await expect(failing).rejects.toMatchObject({ status: 400 });

      // Cancelled straight away, not after its 60 s wait
      await expect(waiting).rejects.toThrow(/cancelled/);
      // Its retry timer is cleared too, not left running for 60 s
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(120_000);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('edge cases', () => {
    it('keeps the outer fill’s request in flight when a nested fill ends', async () => {
      let outerSignal: AbortSignal | undefined;
      let release!: () => void;
      const fetchMock = vi.fn<typeof fetch>((input, init) => {
        if (String(input).includes('session_key=1')) {
          outerSignal = init?.signal ?? undefined;
          return new Promise<Response>(resolve => (release = () => resolve(json(position))));
        }
        return Promise.resolve(json({}, { status: 400 }));
      });
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });

      const rows = await fill(async () => {
        const outer = openf1Fetch('position', { session_key: 1 });
        // The inner fill fails and ends while the outer request is still downloading
        await measureOpenF1Usage(() => openf1Fetch('position', { session_key: 2 }), {
          scope: 'season',
          key: 2025
        }).catch(() => undefined);
        expect(outerSignal?.aborted).toBe(false);
        release();
        return outer;
      });

      expect(rows).toHaveLength(3);
    });

    it('sends nothing a fill asks for after its deadline', async () => {
      // 150 s, before the first request's last 429 would end it at 180 s
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
      const fetchMock = vi.fn<typeof fetch>(async () =>
        json({ detail: 'slow down' }, { status: 429, headers: { 'retry-after': '60' } })
      );
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });

      // Work that swallows the cancellation and asks again must not reach OpenF1
      const outcome = fill(async () => {
        await openf1Fetch('position', { session_key: 1 }).catch(() => undefined);
        return openf1Fetch('position', { session_key: 2 });
      }).catch(e => e);
      await vi.advanceTimersByTimeAsync(150_000);
      const error = await outcome;

      expect(error).toBeInstanceOf(OpenF1Error);
      expect(error.message).toMatch(/cancelled/);
      expect(fetchMock.mock.calls.every(([url]) => String(url).includes('session_key=1'))).toBe(
        true
      );
    });

    it('drops a failed fill’s queued requests from the app’s shared throttle, not another’s', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
      delete holder.openf1Schedule;
      vi.resetModules();
      const sent: number[] = [];
      const fetchMock = vi.fn<typeof fetch>(async input => {
        const key = Number(new URL(String(input)).searchParams.get('session_key'));
        sent.push(key);
        return key === 1 ? json({}, { status: 400 }) : json(position);
      });
      vi.stubGlobal('fetch', fetchMock);
      const app = await import('./client');
      const usage = await import('./usage');
      // More than the 30 a minute between them: dropped requests must not use up the minute
      const failing = usage
        .measureOpenF1Usage(
          () =>
            Promise.all(
              Array.from({ length: 30 }, (_, i) =>
                app.openf1Fetch('position', { session_key: i + 1 })
              )
            ),
          { scope: 'timeline', key: 1 }
        )
        .catch(e => e);
      const other = usage.measureOpenF1Usage(
        () =>
          Promise.all(
            [101, 102, 103, 104].map(key => app.openf1Fetch('position', { session_key: key }))
          ),
        { scope: 'season', key: 2025 }
      );

      await vi.advanceTimersByTimeAsync(10_000);

      expect(await failing).toMatchObject({ status: 400 });
      await expect(other).resolves.toHaveLength(4);
      // Key 1 and whatever the throttle had already started; never the rest of the 30
      expect(sent.filter(key => key < 100).length).toBeLessThanOrEqual(3);
      expect(sent.filter(key => key > 100)).toEqual([101, 102, 103, 104]);
      vi.unstubAllGlobals();
    });
  });

  it('cancels its requests at the deadline', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    // Every answer says wait a minute: without the deadline this would go on for good
    const fetchMock = vi.fn<typeof fetch>(async () =>
      json({ detail: 'slow down' }, { status: 429, headers: { 'retry-after': '60' } })
    );
    const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });
    let settled = false;

    // Asks again whenever a request gives up, until it's cancelled
    const outcome = fill(async () => {
      for (let key = 1; ; key++) {
        await openf1Fetch('position', { session_key: key }).catch((error: Error) => {
          if (/cancelled/.test(error.message)) throw error;
        });
      }
    })
      .catch(e => e)
      .finally(() => (settled = true));
    await vi.advanceTimersByTimeAsync(149_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const error = await outcome;

    expect(error).toBeInstanceOf(OpenF1Error);
    expect(error.message).toMatch(/cancelled/);
    expect(error.cause.message).toMatch(/150 s deadline/);
    const sent = fetchMock.mock.calls.length;
    await vi.advanceTimersByTimeAsync(300_000);
    expect(fetchMock).toHaveBeenCalledTimes(sent);
  });

  describe.each([['phase-production-build'], ['phase-production-server'], [undefined]])(
    'with NEXT_PHASE %s',
    phase => {
      afterEach(() => vi.unstubAllEnvs());

      it('cancels a fill at 150 s, building or serving', async () => {
        vi.stubEnv('NEXT_PHASE', phase);
        vi.resetModules();
        const usage = await import('./usage');
        const client = await import('./client');
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
        const fetchMock = vi.fn<typeof fetch>(async () =>
          json({ detail: 'slow down' }, { status: 429, headers: { 'retry-after': '60' } })
        );
        const openf1Fetch = client.createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });
        let settled = false;

        const outcome = usage
          .measureOpenF1Usage(
            async () => {
              for (let key = 1; ; key++) {
                await openf1Fetch('position', { session_key: key }).catch((error: Error) => {
                  if (/cancelled/.test(error.message)) throw error;
                });
              }
            },
            { scope: 'timeline', key: 1 }
          )
          .catch((e: Error) => e)
          .finally(() => (settled = true));
        await vi.advanceTimersByTimeAsync(149_999);
        expect(settled).toBe(false);
        await vi.advanceTimersByTimeAsync(1);

        expect(((await outcome) as Error & { cause: Error }).cause.message).toMatch(
          /150 s deadline/
        );
      });
    }
  );

  it('reads no env var in the fill code, so cached entries keep one key across phases', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL('./usage.ts', import.meta.url), 'utf8');

    expect(source).not.toMatch(/process\.env/);
  });

  it('takes an explicit deadline over the default', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    const fetchMock = vi.fn<typeof fetch>(async () =>
      json({ detail: 'slow down' }, { status: 429, headers: { 'retry-after': '60' } })
    );
    const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });

    const outcome = fill(() => openf1Fetch('position', { session_key: 1 }), {
      deadline: 10_000
    }).catch(e => e);
    await vi.advanceTimersByTimeAsync(10_000);

    expect((await outcome).cause.message).toMatch(/10 s deadline/);
  });

  describe('outside the retry budget', () => {
    it('retries an optional request with the budget spent, and leaves the budget alone', async () => {
      const fetchMock = vi.fn<typeof fetch>(async input =>
        String(input).includes('session_key=9') ? unavailable() : json(position)
      );
      fetchMock.mockResolvedValueOnce(unavailable());
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, sleep: noWait, minGap: 0 });

      const rows = await fill(
        async () => {
          // A required 503 spends the one retry there is
          await openf1Fetch('position', { session_key: 1 });
          // An optional request still gets the client's 3 retries
          await outsideRetryBudget(() => openf1Fetch('weather', { session_key: 9 })).catch(
            () => undefined
          );
          return openf1Fetch('position', { session_key: 2 });
        },
        { retryBudget: 1 }
      );

      expect(rows).toHaveLength(3);
      const weather = fetchMock.mock.calls.filter(([url]) => String(url).includes('weather'));
      expect(weather).toHaveLength(4);
      // Its requests and retries still count on the fill's line
      expect(usageLines(log)).toEqual([
        expect.objectContaining({ outcome: 'ok', requests: 7, retries: 4 })
      ]);
    });

    it('doesn’t spend the budget the required requests need', async () => {
      const fetchMock = vi.fn<typeof fetch>(async input =>
        String(input).includes('weather') ? unavailable() : json(position)
      );
      fetchMock.mockResolvedValueOnce(unavailable());
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, sleep: noWait, minGap: 0 });

      const rows = await fill(
        async () => {
          await outsideRetryBudget(() => openf1Fetch('weather', { session_key: 1 })).catch(
            () => undefined
          );
          return openf1Fetch('position', { session_key: 1 });
        },
        { retryBudget: 0 }
      );

      // The first call answered 503 for weather; the position request then succeeds first time
      expect(rows).toHaveLength(3);
    });

    it('is still cancelled when the fill ends', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
      const fetchMock = vi.fn<typeof fetch>(async input =>
        String(input).includes('session_key=1')
          ? json({}, { status: 400 })
          : json({ detail: 'slow down' }, { status: 429, headers: { 'retry-after': '60' } })
      );
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, minGap: 0 });
      let optional: Promise<unknown> | undefined;

      const failing = fill(async () => {
        optional = outsideRetryBudget(() => openf1Fetch('weather', { session_key: 2 }));
        await vi.advanceTimersByTimeAsync(1_000);
        return openf1Fetch('position', { session_key: 1 });
      });
      await expect(failing).rejects.toMatchObject({ status: 400 });

      await expect(optional).rejects.toThrow(/cancelled/);
      await vi.advanceTimersByTimeAsync(300_000);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('just runs the work outside a fill', async () => {
      const fetchMock = vi.fn<typeof fetch>(async () => unavailable());
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, sleep: noWait, minGap: 0 });

      await expect(
        outsideRetryBudget(() => openf1Fetch('weather', { session_key: 1 }))
      ).rejects.toMatchObject({ status: 503 });
      expect(fetchMock).toHaveBeenCalledTimes(4);
      expect(usageLines(log)).toEqual([]);
    });

    it('belongs to the nearest fill when fills nest', async () => {
      const fetchMock = vi.fn<typeof fetch>(async () => unavailable());
      const openf1Fetch = createOpenF1Fetch({ fetch: fetchMock, sleep: noWait, minGap: 0 });

      await fill(
        () =>
          measureOpenF1Usage(
            () =>
              outsideRetryBudget(() =>
                outsideRetryBudget(() => openf1Fetch('weather', { session_key: 1 }))
              ).catch(() => undefined),
            { scope: 'season', key: 2025, retryBudget: 0 }
          ),
        { retryBudget: 0 }
      );

      expect(
        usageLines(log).map(({ scope, requests, retries }) => ({ scope, requests, retries }))
      ).toEqual([{ scope: 'season', requests: 4, retries: 3 }]);
    });
  });
});
