import { useEffect, useEffectEvent, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

/* Below `lg` the panel is in the page's single column, so it may be scrolled out of sight */
const STACKED = '(max-width: 1023.98px)';

interface Options {
  /* The driver the panel is showing */
  driver: number;
  /* The panel was opened from the keyboard */
  keyboard: boolean;
}

/*
 * As the driver panel opens or switches driver: focus goes to its Close button when a key opened
 * it (a mouse click leaves focus in the tower), and on phones the page scrolls so the panel's top
 * is in view. Put `panelRef` on the panel and `closeRef` on its Close button.
 */
export const useDriverPanelArrival = ({ driver, keyboard }: Options) => {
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

  useEffect(() => arrive(keyboard), [driver, keyboard]);

  return { panelRef, closeRef };
};
