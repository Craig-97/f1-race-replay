import { Transition } from 'motion/react';

/* Sliding "you are here" indicators: season tabs underline, segmented control pill */
export const INDICATOR_SPRING = {
  type: 'spring',
  bounce: 0.2,
  visualDuration: 0.35
} satisfies Transition;

/* Circuit outlines drawing themselves (pathLength 0 → 1): cards, race heroes, the replay loader */
export const OUTLINE_DRAW_EASE = [0.22, 1, 0.36, 1] as const;
