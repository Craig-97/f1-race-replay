import { Transition } from 'motion/react';

/* Hover / keyboard focus: the card lifts and grows a little, and springs back when left */
export const CARD_HOVER = {
  variants: { rest: { y: 0, scale: 1 }, active: { y: -4, scale: 1.02 } },
  transition: { type: 'spring', bounce: 0.3, visualDuration: 0.3 } satisfies Transition
};

/* Cards enter in calendar order across a row (up to 4 columns), 40 ms apart */
export const ROW_STAGGER = 0.04;
export const MAX_COLUMNS = 4;

export const TITLE_TAGS = { 2: 'h2', 3: 'h3' } as const;

/* Text styles the skeleton shares, so its placeholder rows are exactly one line of each */
export const CARD_TEXT = {
  // Round and date, circuit and country
  meta: 'text-sm',
  title: 'font-display text-2xl leading-tight font-bold'
};

export const CARD_SURFACE =
  'relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-panel p-5';
