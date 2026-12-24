/*
 * Phones stack P1, P2, P3, each with the photo on the right; from sm they stand side by side as
 * P2, P1, P3 with the photo on top, the winner's the largest. `sizes` is the widest it's shown.
 */
export const PLACES = {
  1: {
    order: 'sm:order-2',
    photo: 'w-36 sm:h-52 sm:w-full lg:h-72',
    sizes: '(width >= 64rem) 420px, (width >= 40rem) 32vw, 160px',
    delay: '0s'
  },
  2: {
    order: 'sm:order-1',
    photo: 'w-32 sm:h-40 sm:w-full lg:h-56',
    sizes: '(width >= 64rem) 420px, (width >= 40rem) 32vw, 140px',
    delay: '0.1s'
  },
  3: {
    order: 'sm:order-3',
    photo: 'w-32 sm:h-36 sm:w-full lg:h-48',
    sizes: '(width >= 64rem) 420px, (width >= 40rem) 32vw, 140px',
    delay: '0.2s'
  }
} as const;

export const PODIUM_LIST = 'grid gap-4 sm:grid-cols-3 sm:items-end';
export const PODIUM_CARD =
  'relative flex overflow-hidden rounded-xl border border-line bg-panel sm:flex-col-reverse';
// The place sits over the photo's corner from sm
export const PODIUM_TEXT_COLUMN = 'relative flex min-w-0 flex-1 flex-col items-start gap-1 p-5';
export const PODIUM_PHOTO = 'relative shrink-0 self-end pt-3 sm:w-full sm:px-4 sm:pt-4';

/* Text styles the skeleton shares, so its placeholder rows are exactly one line of each */
export const PODIUM_TEXT = {
  place: 'mb-4 font-display text-5xl leading-none font-bold italic sm:text-4xl lg:text-5xl sm:mb-2',
  name: 'font-display text-2xl leading-tight font-bold sm:text-xl lg:text-2xl',
  line: 'text-sm'
};
