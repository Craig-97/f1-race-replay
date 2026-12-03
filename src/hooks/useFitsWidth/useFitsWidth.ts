import { useLayoutEffect, useRef, useState } from 'react';

/*
 * Whether a piece of text fits the width of its container, for choosing a shorter text instead of
 * cutting it off. Put `containerRef` on the box that sets the width and `contentRef` on an
 * invisible, non-wrapping copy of the full text. It measures on mount, when `dependency` changes
 * and when the container or the text resizes (never per frame), and re-renders only when the
 * answer changes.
 */
export const useFitsWidth = (dependency: string) => {
  const containerRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const [fits, setFits] = useState(true);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    const measure = () => setFits(content.offsetWidth <= container.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    // The copy changes size when the web font swaps in; measuring doesn't resize either box
    observer.observe(content);
    return () => observer.disconnect();
  }, [dependency]);

  return { containerRef, contentRef, fits };
};
