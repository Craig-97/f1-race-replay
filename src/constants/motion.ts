import { Transition } from 'motion/react';

/* Page entrances (calendar heading, race hero, replay top bar): opacity and y 12 → 0 */
export const ENTRANCE_SPRING = {
  type: 'spring',
  bounce: 0,
  visualDuration: 0.45
} satisfies Transition;

/* Delay between the children of an entrance */
export const ENTRANCE_STAGGER = 0.06;

/* With reduced motion, entrances only fade */
export const REDUCED_FADE = { type: 'tween', ease: 'easeOut', duration: 0.2 } satisfies Transition;

/* Sliding "you are here" indicators: season tabs underline, segmented control pill */
export const INDICATOR_SPRING = {
  type: 'spring',
  bounce: 0.2,
  visualDuration: 0.35
} satisfies Transition;
