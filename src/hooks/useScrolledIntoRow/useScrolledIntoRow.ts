import { RefObject, useLayoutEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

/*
 * Keeps one item of a sideways-scrolling row in view: put there on mount, and scrolled to when
 * another is chosen. `index` is its place among `list`'s children. Only the row scrolls, never the
 * page.
 */
export const useScrolledIntoRow = <Scroller extends HTMLElement, List extends HTMLElement>(
  index: number
): { scroller: RefObject<Scroller | null>; list: RefObject<List | null> } => {
  const scroller = useRef<Scroller>(null);
  const list = useRef<List>(null);
  const shown = useRef(false);
  const reduceMotion = useReducedMotion();

  useLayoutEffect(() => {
    const row = scroller.current;
    const item = list.current?.children[index];
    if (!row || !item || row.scrollWidth <= row.clientWidth) return;
    const { left, width } = item.getBoundingClientRect();
    const middle = left + width / 2 - row.getBoundingClientRect().left;
    row.scrollTo({
      left: row.scrollLeft + middle - row.clientWidth / 2,
      behavior: shown.current && !reduceMotion ? 'smooth' : 'instant'
    });
  }, [index, reduceMotion]);

  // Next.js keeps visited pages alive but hidden: the next showing puts it there at once again
  useLayoutEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  return { scroller, list };
};
