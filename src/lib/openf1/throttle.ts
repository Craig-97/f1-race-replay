const MINUTE = 60_000;

interface ThrottleOptions {
  /* Most tasks running at once */
  concurrency: number;
  /* Least time between two task starts, in milliseconds */
  minGap: number;
  /* Most task starts in any 60 s */
  perMinute?: number;
}

/*
 * Returns a scheduler that runs async tasks in order, at most `concurrency` at once, at least
 * `minGap` ms apart and at most `perMinute` starts in any minute. Shared on purpose: it
 * protects the API, not one request.
 */
export const createThrottle = ({ concurrency, minGap, perMinute = Infinity }: ThrottleOptions) => {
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

  return <T>(task: () => Promise<T>) =>
    new Promise<T>((resolve, reject) => {
      queue.push(() => {
        Promise.resolve()
          .then(task)
          .then(resolve, reject)
          .finally(() => {
            running--;
            pump();
          });
      });
      pump();
    });
};
