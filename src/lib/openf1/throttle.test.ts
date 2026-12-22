// @vitest-environment node
import { createThrottle } from './throttle';

const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>(done => (resolve = done));
  return { promise, resolve };
};

describe('createThrottle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts tasks at least minGap apart', async () => {
    const schedule = createThrottle({ concurrency: 3, minGap: 350 });
    const starts: number[] = [];
    const tasks = [1, 2, 3].map(() =>
      schedule(async () => {
        starts.push(performance.now());
      })
    );

    await vi.runAllTimersAsync();
    await Promise.all(tasks);

    expect(starts).toHaveLength(3);
    expect(starts[1] - starts[0]).toBeGreaterThanOrEqual(350);
    expect(starts[2] - starts[1]).toBeGreaterThanOrEqual(350);
  });

  it('starts up to `perSecond` tasks together, and the next once a second has passed', async () => {
    const schedule = createThrottle({ concurrency: 10, perSecond: 3 });
    const started: number[] = [];
    const from = performance.now();
    for (let index = 0; index < 7; index++) {
      void schedule(async () => {
        started.push(performance.now() - from);
      });
    }

    await vi.advanceTimersByTimeAsync(5000);
    expect(started).toEqual([0, 0, 0, 1100, 1100, 1100, 2200]);
  });

  it('runs no more than `concurrency` tasks at once', async () => {
    const schedule = createThrottle({ concurrency: 2, minGap: 0 });
    const gates = [deferred(), deferred(), deferred()];
    let running = 0;
    let most = 0;
    const tasks = gates.map(gate =>
      schedule(async () => {
        running++;
        most = Math.max(most, running);
        await gate.promise;
        running--;
      })
    );

    await vi.advanceTimersByTimeAsync(0);
    expect(running).toBe(2);

    gates.forEach(gate => gate.resolve());
    await Promise.all(tasks);
    expect(most).toBe(2);
  });

  it('starts no more than `perMinute` tasks in any minute', async () => {
    const schedule = createThrottle({ concurrency: 10, minGap: 0, perMinute: 2 });
    const starts: number[] = [];
    const tasks = [1, 2, 3].map(() =>
      schedule(async () => {
        starts.push(performance.now());
      })
    );

    await vi.runAllTimersAsync();
    await Promise.all(tasks);

    expect(starts[1] - starts[0]).toBeLessThan(1000);
    expect(starts[2] - starts[0]).toBeGreaterThanOrEqual(60_000);
  });

  it('passes on results and errors, and keeps going after a failure', async () => {
    const schedule = createThrottle({ concurrency: 1, minGap: 0 });
    const failed = schedule(() => Promise.reject(new Error('boom')));
    const passed = schedule(async () => 'ok');

    await expect(failed).rejects.toThrow('boom');
    await expect(passed).resolves.toBe('ok');
  });

  it('drops a cancelled task from the queue without using its slot', async () => {
    const schedule = createThrottle({ concurrency: 1, minGap: 0 });
    const first = deferred();
    const ran: string[] = [];
    const controller = new AbortController();

    const running = schedule(async () => {
      ran.push('running');
      await first.promise;
    });
    const cancelled = schedule(async () => ran.push('cancelled'), { signal: controller.signal });
    const after = schedule(async () => ran.push('after'));
    controller.abort(new Error('fill ended'));

    await expect(cancelled).rejects.toThrow('fill ended');
    first.resolve();
    await Promise.all([running, after]);
    expect(ran).toEqual(['running', 'after']);
  });

  it('rejects at once when the signal has already aborted', async () => {
    const schedule = createThrottle({ concurrency: 1, minGap: 0 });
    const task = vi.fn(async () => 'ok');

    await expect(schedule(task, { signal: AbortSignal.abort(new Error('gone')) })).rejects.toThrow(
      'gone'
    );
    expect(task).not.toHaveBeenCalled();
  });

  it('cancels a task waiting for the per-minute window', async () => {
    const schedule = createThrottle({ concurrency: 10, minGap: 0, perMinute: 1 });
    const controller = new AbortController();
    const task = vi.fn(async () => 'late');

    await schedule(async () => 'first');
    const waiting = schedule(task, { signal: controller.signal });
    const outcome = waiting.catch((error: Error) => error.message);
    await vi.advanceTimersByTimeAsync(30_000);
    controller.abort(new Error('fill ended'));
    await vi.advanceTimersByTimeAsync(60_000);

    await expect(outcome).resolves.toBe('fill ended');
    expect(task).not.toHaveBeenCalled();
  });

  it('cancels a task waiting on minGap, and the next starts on time without losing a slot', async () => {
    const schedule = createThrottle({ concurrency: 10, minGap: 350, perMinute: 2 });
    const controller = new AbortController();
    const starts: Record<string, number> = {};
    const task = (name: string) => async () => {
      starts[name] = performance.now();
    };

    const first = schedule(task('first'));
    const cancelled = schedule(task('cancelled'), { signal: controller.signal });
    const next = schedule(task('next'));
    const outcome = cancelled.catch((error: Error) => error.message);
    await vi.advanceTimersByTimeAsync(100);
    controller.abort(new Error('fill ended'));
    await vi.advanceTimersByTimeAsync(1_000);

    await expect(outcome).resolves.toBe('fill ended');
    await Promise.all([first, next]);
    expect(Object.keys(starts)).toEqual(['first', 'next']);
    // The cancelled task took neither the minGap turn nor one of the two starts a minute
    expect(starts.next - starts.first).toBeGreaterThanOrEqual(350);
    expect(starts.next - starts.first).toBeLessThan(1_000);
  });

  it('leaves a running task alone when its signal aborts', async () => {
    const schedule = createThrottle({ concurrency: 1, minGap: 0 });
    const controller = new AbortController();

    const running = schedule(
      async () => {
        controller.abort(new Error('fill ended'));
        return 'finished';
      },
      { signal: controller.signal }
    );

    await expect(running).resolves.toBe('finished');
  });
});
