import { useEffect, useEffectEvent, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

/* Below `lg` the panel is in the page's single column, so it may be scrolled out of sight */
const STACKED = '(max-width: 1023.98px)';

interface Options {
  /* What the panel is showing: another value is another arrival */
  shown: string | number;
  /* The panel was opened from the keyboard */
  keyboard: boolean;
}

/*
 * As a panel under the map opens, or switches to another driver: focus goes to its Close button when a key opened
 * it (a mouse click lets go of focus), and on phones the page scrolls so the panel's top
 * is in view. Put `panelRef` on the panel and `closeRef` on its Close button.
 */
export const usePanelArrival = ({ shown, keyboard }: Options) => {
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();

  // Reads reduced motion when it arrives, without running again if that setting changes
  const arrive = useEffectEvent((byKeyboard: boolean) => {
    if (byKeyboard) closeRef.current?.focus({ preventScroll: true });
    if (window.matchMedia(STACKED).matches) {
      panelRef.current?.scrollIntoView({
        block: 'start',
        behavior: reduceMotion ? 'instant' : 'smooth'
      });
    }
  });

  useEffect(() => arrive(keyboard), [shown, keyboard]);

  return { panelRef, closeRef };
};
