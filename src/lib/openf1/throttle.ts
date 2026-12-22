const MINUTE = 60_000;
// 100 ms over, as requests sent a second apart can arrive closer together than that
const SECOND = 1100;

interface ThrottleOptions {
  /* Most tasks running at once */
  concurrency: number;
  /* Least time between two task starts, in milliseconds */
  minGap?: number;
  /* Most task starts in any second. They may start together: only the count is limited */
  perSecond?: number;
  /* Most task starts in any 60 s */
  perMinute?: number;
}

/*
 * Returns a scheduler that runs async tasks in order, at most `concurrency` at once, at least
 * `minGap` ms apart and at most `perSecond` and `perMinute` starts in any second and minute. Shared on purpose: it
 * protects the API, not one request.
 */
export const createThrottle = ({
  concurrency,
  minGap = 0,
  perSecond = Infinity,
  perMinute = Infinity
}: ThrottleOptions) => {
  const queue: (() => void)[] = [];
  const starts: number[] = [];
  let running = 0;
  let lastStart = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const pump = () => {
    if (timer !== undefined || running >= concurrency || queue.length === 0) return;
    const now = performance.now();
    while (starts.length > 0 && starts[0] <= now - MINUTE) starts.shift();
    const wait = Math.max(
      lastStart + minGap - now,
      starts.length >= perSecond ? starts[starts.length - perSecond] + SECOND - now : 0,
      starts.length >= perMinute ? starts[0] + MINUTE - now : 0
    );
    if (wait > 0) {
      timer = setTimeout(() => {
        timer = undefined;
        pump();
      }, wait);
      return;
    }
    lastStart = performance.now();
    starts.push(lastStart);
    running++;
    queue.shift()!();
    pump();
  };

  /*
   * Queues `task`. Once `signal` aborts, a task that hasn't started leaves the queue without
   * using a slot and rejects with the signal's reason; a running task isn't touched.
   */
  return <T>(task: () => Promise<T>, { signal }: { signal?: AbortSignal } = {}) =>
    new Promise<T>((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason);
        return;
      }
      const cancel = () => {
        const index = queue.indexOf(start);
        if (index === -1) return;
        queue.splice(index, 1);
        reject(signal!.reason);
      };
      const start = () => {
        signal?.removeEventListener('abort', cancel);
        Promise.resolve()
          .then(task)
          .then(resolve, reject)
          .finally(() => {
            running--;
            pump();
          });
      };
      signal?.addEventListener('abort', cancel, { once: true });
      queue.push(start);
      pump();
    });
};
