// Desktop shows P2, P1, P3 with P1 raised like a podium; phones stack them P1, P2, P3
export const PLACES = {
  1: { order: 'sm:order-2', step: 'sm:pb-16', delay: '0s' },
  2: { order: 'sm:order-1', step: 'sm:pb-10', delay: '0.1s' },
  3: { order: 'sm:order-3', step: 'sm:pb-6', delay: '0.2s' }
} as const;

/* Text styles the skeleton shares, so its placeholder rows are exactly one line of each */
export const PODIUM_TEXT = {
  place: 'font-display text-5xl leading-none font-bold italic sm:text-6xl',
  time: 'text-sm',
  name: 'font-display text-2xl leading-tight font-bold',
  team: 'mt-1 text-sm'
};

export const PODIUM_CARD = 'relative overflow-hidden rounded-xl border border-line bg-panel p-5';
