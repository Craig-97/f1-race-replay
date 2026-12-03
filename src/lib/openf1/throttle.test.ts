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
});
