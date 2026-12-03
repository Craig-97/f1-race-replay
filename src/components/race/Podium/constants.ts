// Desktop shows P2, P1, P3 with P1 raised like a podium; phones stack them P1, P2, P3
export const PLACES = {
  1: { order: 'sm:order-2', step: 'sm:pb-16', delay: '0s' },
  2: { order: 'sm:order-1', step: 'sm:pb-10', delay: '0.1s' },
  3: { order: 'sm:order-3', step: 'sm:pb-6', delay: '0.2s' }
} as const;

export const PODIUM_CARD = 'relative overflow-hidden rounded-xl border border-line bg-panel p-5';
