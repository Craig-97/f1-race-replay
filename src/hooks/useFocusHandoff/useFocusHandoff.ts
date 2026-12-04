import { RefObject, useLayoutEffect, useRef } from 'react';

interface Options {
  /* The element is on its way out, though it may still be on screen while it animates */
  leaving: boolean;
  /* Where its focus goes */
  to: RefObject<HTMLElement | null>;
}

/*
 * For an element that leaves by itself: put the returned ref on it. As it starts to leave, focus
 * moves to `to` if the element holds it, so focus never drops to the page, and the element goes
 * inert so it can't take focus back on its way out. Focus held elsewhere isn't touched.
 */
export const useFocusHandoff = <T extends HTMLElement>({ leaving, to }: Options) => {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (leaving && element.contains(document.activeElement)) {
      to.current?.focus({ preventScroll: true });
    }
    element.toggleAttribute('inert', leaving);
  }, [leaving, to]);

  return ref;
};
