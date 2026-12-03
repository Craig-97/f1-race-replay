import { useEffect, useState } from 'react';

/*
 * Whole seconds since the component mounted or `key` last changed, ticking once a second
 * (for loading copy that changes the longer a wait runs)
 */
export const useElapsedSeconds = (key: string) => {
  const [elapsed, setElapsed] = useState({ key, seconds: 0 });

  useEffect(() => {
    const started = performance.now();
    const timer = setInterval(() => {
      setElapsed({ key, seconds: Math.floor((performance.now() - started) / 1000) });
    }, 1000);
    return () => clearInterval(timer);
  }, [key]);

  // A new key starts from 0 at once, before its first tick
  return elapsed.key === key ? elapsed.seconds : 0;
};
