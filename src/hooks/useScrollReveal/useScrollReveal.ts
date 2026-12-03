import { useLayoutEffect, useRef } from 'react';
import {
  animate,
  AnimationPlaybackControls,
  inView,
  Transition,
  useMotionValue,
  useReducedMotion
} from 'motion/react';
import { OUTLINE_DRAW_EASE } from '~/constants';

const ENTER_SPRING = { type: 'spring', bounce: 0.15, visualDuration: 0.5 } satisfies Transition;
const DRAW = { duration: 1.1, ease: OUTLINE_DRAW_EASE } satisfies Transition;
// The outline starts drawing once the card has mostly risen into place
const DRAW_AFTER_ENTER = 0.2;

interface Options {
  // Seconds, to stagger the cards of a row
  delay: number;
}

/*
 * Fades and lifts an element in when it scrolls into view (once), then draws its outline.
 * The server HTML shows it in place: only elements still below the fold at hydration are hidden
 * (before paint) and revealed later, so nothing on the first screen waits for JavaScript.
 * Reduced motion: no reveal and the outline is drawn at once.
 *
 * Returns the ref for the element, its `opacity` and `y` motion values, and `draw` (0 → 1) for
 * the outline. No React state: nothing re-renders.
 */
export const useScrollReveal = <T extends Element>({ delay }: Options) => {
  const ref = useRef<T>(null);
  const opacity = useMotionValue(1);
  const y = useMotionValue(0);
  const draw = useMotionValue(0);
  const reduceMotion = useReducedMotion();

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (reduceMotion) {
      // Also shows a card hidden for a reveal, if reduced motion switched on before it ran
      opacity.set(1);
      y.set(0);
      draw.set(1);
      return;
    }

    const controls: AnimationPlaybackControls[] = [];
    const stopAll = () => controls.forEach(control => control.stop());

    // Already on screen: leave it be and just draw the outline
    if (element.getBoundingClientRect().top < window.innerHeight) {
      controls.push(animate(draw, 1, { ...DRAW, delay }));
      return stopAll;
    }

    opacity.set(0);
    y.set(24);
    const stopWatching = inView(
      element,
      () => {
        controls.push(
          animate(opacity, 1, { ...ENTER_SPRING, delay }),
          animate(y, 0, { ...ENTER_SPRING, delay }),
          animate(draw, 1, { ...DRAW, delay: delay + DRAW_AFTER_ENTER })
        );
      },
      { amount: 0.3 }
    );
    return () => {
      stopWatching();
      stopAll();
    };
  }, [reduceMotion, delay, opacity, y, draw]);

  return { ref, opacity, y, draw };
};
