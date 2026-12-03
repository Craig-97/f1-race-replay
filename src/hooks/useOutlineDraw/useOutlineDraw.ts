import { useEffect } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'motion/react';
import { OUTLINE_DRAW_EASE } from '~/constants';

interface Options {
  // Seconds
  duration: number;
  delay?: number;
  // False when something else drives the outline: the value then stays at 0, untouched
  enabled?: boolean;
}

/*
 * How much of a circuit outline is drawn (0 → 1), animated once on mount. With reduced motion
 * it is drawn at once.
 */
export const useOutlineDraw = ({ duration, delay = 0, enabled = true }: Options) => {
  const progress = useMotionValue(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!enabled) return;
    if (reduceMotion) {
      progress.set(1);
      return;
    }
    const controls = animate(progress, 1, { duration, delay, ease: OUTLINE_DRAW_EASE });
    return () => controls.stop();
  }, [progress, reduceMotion, duration, delay, enabled]);

  return progress;
};
