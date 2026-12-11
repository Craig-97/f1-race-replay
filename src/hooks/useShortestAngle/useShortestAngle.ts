import { useEffect } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'motion/react';
import { WIND_ARROW_SPRING } from '~/constants';

/*
 * An angle in degrees (a motion value) that turns to `target` the short way round: 350° → 10°
 * turns 20°, not 340°. It springs there, or jumps with reduced motion.
 */
export const useShortestAngle = (target: number) => {
  const angle = useMotionValue(target);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const current = angle.get();
    const next = current + ((((target - current) % 360) + 540) % 360) - 180;
    if (reduceMotion) {
      angle.set(next);
      return;
    }
    const controls = animate(angle, next, WIND_ARROW_SPRING);
    return () => controls.stop();
  }, [angle, target, reduceMotion]);

  return angle;
};
