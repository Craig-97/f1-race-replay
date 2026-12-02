interface ThrottleOptions {
  /* Most tasks running at once */
  concurrency: number;
  /* Least time between two task starts, in milliseconds */
  minGap: number;
}

/*
 * Returns a scheduler that runs async tasks in order, at most `concurrency` at once and at least
 * `minGap` ms apart. Shared on purpose: it protects the API, not one request.
 */
export const createThrottle = ({ concurrency, minGap }: ThrottleOptions) => {
  const queue: (() => void)[] = [];
  let running = 0;
  let lastStart = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const pump = () => {
    if (timer !== undefined || running >= concurrency || queue.length === 0) return;
    const wait = lastStart + minGap - performance.now();
    if (wait > 0) {
      timer = setTimeout(() => {
        timer = undefined;
        pump();
      }, wait);
      return;
    }
    lastStart = performance.now();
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
