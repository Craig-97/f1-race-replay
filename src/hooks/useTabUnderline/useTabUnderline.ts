import { useLayoutEffect, useRef, useState } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'motion/react';
import { INDICATOR_SPRING } from '~/constants';

interface Options {
  // The tabs' keys, in the order they're shown
  keys: string[];
  // The tab on screen
  active: string;
  // How it slides
  spring?: typeof INDICATOR_SPRING;
}

// Every tab is the same width, so the underline moves a whole tab per step
const offsetOf = (keys: string[], key: string) => `${Math.max(0, keys.indexOf(key)) * 100}%`;

/*
 * Where a row of tab links puts its underline. A click moves it to that tab straight away,
 * before the page has changed, and a change of tab on screen (Back, Forward) moves it too.
 *
 * Next.js keeps visited pages and layouts alive but hidden (Activity). So the underline only
 * slides while this copy stays on screen: on mount, or when it's shown again, it's put under its
 * tab at once, and a hidden copy forgets its click.
 */
export const useTabUnderline = ({ keys, active, spring = INDICATOR_SPRING }: Options) => {
  const [clicked, setClicked] = useState<string | null>(null);
  const [lastActive, setLastActive] = useState(active);
  // A new tab on screen takes over from the last click
  if (active !== lastActive) {
    setLastActive(active);
    setClicked(null);
  }
  const underlined = clicked ?? active;
  const offset = offsetOf(keys, underlined);
  const x = useMotionValue(offsetOf(keys, active));
  const reduceMotion = useReducedMotion();
  const onScreen = useRef(false);

  // Declared first: when this copy is shown (again), it runs before `onScreen` is set
  useLayoutEffect(() => {
    if (onScreen.current && !reduceMotion) animate(x, offset, spring);
    else x.jump(offset);
  }, [x, offset, reduceMotion, spring]);

  useLayoutEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
      setClicked(null);
    };
  }, []);

  return { x, underlined, select: setClicked };
};
