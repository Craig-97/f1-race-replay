import { useEffect } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'motion/react';
import { OUTLINE_DRAW_EASE } from '~/constants';

// Seconds per loop: the line draws, holds briefly, then fades before the next lap
const LOOP = 1.8;

/*
 * A circuit outline drawing itself over and over (the replay loader): `draw` for its
 * pathLength (0 → 1) and `opacity` fading it out at the end of each loop. With reduced motion
 * it is drawn once, fully, and stays.
 */
export const useOutlineDrawLoop = () => {
  const draw = useMotionValue(0);
  const opacity = useMotionValue(1);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) {
      draw.set(1);
      opacity.set(1);
      return;
    }
    const loop = { duration: LOOP, repeat: Infinity, times: [0, 0.7, 1] };
    const drawing = animate(draw, [0, 1, 1], { ...loop, ease: [OUTLINE_DRAW_EASE, 'linear'] });
    const fading = animate(opacity, [1, 1, 0], { ...loop, ease: ['linear', 'easeOut'] });
    return () => {
      drawing.stop();
      fading.stop();
    };
  }, [draw, opacity, reduceMotion]);

  return { draw, opacity };
};
