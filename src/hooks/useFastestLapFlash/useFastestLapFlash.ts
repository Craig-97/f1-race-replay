import { useEffect, useState } from 'react';
import { FASTEST_LAP_SHOWS } from '~/constants';

export interface FastestLapFlash {
  driver: number;
  /* The lap time (seconds); no two flashes share one, so it also keys the animation */
  time: number;
}

interface Options {
  /* Whose the fastest lap so far is; null for nobody's, or a retired car's */
  driver: number | null;
  /* False for a long seek, which passes fastest laps without showing them */
  enabled: boolean;
}

/*
 * A fastest lap just set, for as long as the timing tower shows it: `best` (seconds, Infinity
 * before any) has come down. The race's first is no news, and going back to an older one isn't new.
 */
export const useFastestLapFlash = (best: number, { driver, enabled }: Options) => {
  const [previous, setPrevious] = useState(best);
  const [flash, setFlash] = useState<FastestLapFlash | null>(null);

  // Adjusting state while rendering, when the fastest lap changes
  if (previous !== best) {
    setPrevious(best);
    const isNew = enabled && driver !== null && Number.isFinite(previous) && best < previous;
    setFlash(isNew ? { driver, time: best } : null);
  }

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), FASTEST_LAP_SHOWS * 1000);
    return () => clearTimeout(timer);
  }, [flash]);

  return flash;
};
