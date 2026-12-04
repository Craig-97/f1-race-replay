import { INSTANT, STANDINGS_GAIN_FADE_IN, STANDINGS_GAIN_FADE_OUT } from '~/constants';

/*
 * What the weekend changed: hidden in the Before view, still taking its width. It fades in late,
 * landing as the rows settle, and out at once. Animated by Motion rather than CSS, which would
 * drop the fade on the rows React moves in the DOM.
 */
export const gainMotion = ({ hidden, instant }: { hidden: boolean; instant: boolean }) => {
  const fade = hidden ? STANDINGS_GAIN_FADE_OUT : STANDINGS_GAIN_FADE_IN;
  return {
    initial: false,
    animate: hidden ? { opacity: 0, y: 4 } : { opacity: 1, y: 0 },
    transition: instant ? INSTANT : fade
  } as const;
};
