import { useLayoutEffect, useState } from 'react';

/*
 * How many times this page has been hidden, to key Motion `layout` elements with. Next.js keeps a
 * visited page alive but hidden (Activity), which cuts a layout animation off and leaves its
 * transform on the element until `layoutDependency` next changes. A new key replaces the element
 * while it's out of sight, so it comes back in its final place with nothing moving.
 */
export const useHiddenCount = () => {
  const [count, setCount] = useState(0);

  useLayoutEffect(() => () => setCount(current => current + 1), []);

  return count;
};
