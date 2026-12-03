import { RefObject, useEffect, useState } from 'react';

/*
 * How many viewBox units one CSS pixel covers in an SVG drawn with `preserveAspectRatio` meet,
 * so markers inside it can keep the same size on screen at any width. Updates on resize only.
 */
export const useViewBoxScale = (
  ref: RefObject<SVGSVGElement | null>,
  viewBox: readonly [number, number, number, number]
) => {
  const [, , width, height] = viewBox;
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const measure = () => {
      const box = svg.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        setScale(Math.max(width / box.width, height / box.height));
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [ref, width, height]);

  return scale;
};
