import { ComponentType, useEffect, useState } from 'react';

/* A component whose code is asked for once the page is up, kept for every later use of it */
export interface LatePart {
  load: () => Promise<ComponentType>;
  loaded: ComponentType | null;
}

/* When to ask again by itself after a failure (ms): a dropped connection is usually brief */
const RETRY_DELAYS = [3000, 15_000, 60_000];

/*
 * Loads a part's code as the component using it mounts. A failure is never kept: it's asked for
 * again by itself a few times, by `retry`, and by the next mount. `failed` stays set until it
 * loads, and `trying` says a request is running.
 */
export const useLatePart = (part: LatePart) => {
  const [Part, setPart] = useState(() => part.loaded);
  const [failures, setFailures] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [trying, setTrying] = useState(true);

  const retry = () => {
    if (trying) return;
    setTrying(true);
    setAttempt(attempt + 1);
  };

  useEffect(() => {
    let left = false;
    part.load().then(
      own => {
        part.loaded = own;
        if (!left) setPart(() => own);
      },
      () => {
        if (left) return;
        setTrying(false);
        setFailures(count => count + 1);
      }
    );
    return () => {
      left = true;
    };
  }, [part, attempt]);

  useEffect(() => {
    const delay = RETRY_DELAYS[failures - 1];
    if (trying || delay === undefined) return;
    const timer = setTimeout(() => {
      setTrying(true);
      setAttempt(count => count + 1);
    }, delay);
    return () => clearTimeout(timer);
  }, [trying, failures]);

  return { Part, failed: failures > 0, trying, retry };
};
