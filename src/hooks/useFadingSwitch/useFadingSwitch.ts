import { useLayoutEffect, useState } from 'react';

/*
 * A switch between views, where the view just picked fades in. Next.js keeps a visited page
 * alive but hidden (Activity) and Motion would play the fade again when it's shown, so a hidden
 * page forgets what was just picked: it comes back as it was left, with nothing moving.
 */
export const useFadingSwitch = <T extends string>(initial: T) => {
  const [selected, setSelected] = useState(initial);
  // The view to fade in; none until the first pick
  const [entering, setEntering] = useState<T | null>(null);

  useLayoutEffect(() => () => setEntering(null), []);

  const select = (view: T) => {
    setSelected(view);
    setEntering(view);
  };

  return { selected, entering, select };
};
