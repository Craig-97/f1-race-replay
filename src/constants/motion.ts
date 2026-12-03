import { Transition } from 'motion/react';

/* Sliding "you are here" indicators: season tabs underline, segmented control pill */
export const INDICATOR_SPRING = {
  type: 'spring',
  bounce: 0.2,
  visualDuration: 0.35
} satisfies Transition;

/* Circuit outlines drawing themselves (pathLength 0 → 1): cards, race heroes, the replay loader */
export const OUTLINE_DRAW_EASE = [0.22, 1, 0.36, 1] as const;

/* Timing tower rows sliding to their new places */
export const TOWER_REORDER_SPRING = {
  type: 'spring',
  bounce: 0.15,
  visualDuration: 0.35
} satisfies Transition;

/* The track map car under the pointer or focus growing */
export const CAR_HIGHLIGHT_SPRING = {
  type: 'spring',
  bounce: 0.3,
  visualDuration: 0.25
} satisfies Transition;

/* The Play / Pause icons swapping */
export const PLAY_ICON_SPRING = {
  type: 'spring',
  bounce: 0,
  visualDuration: 0.2
} satisfies Transition;
