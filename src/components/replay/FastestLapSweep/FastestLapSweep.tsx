'use client';

import { m } from 'motion/react';
import { FASTEST_LAP_SWEEP, FASTEST_LAP_TINT } from '~/constants';

/*
 * Behind a tower row that has just set the fastest lap: a purple band crosses it from left to
 * right and leaves it tinted while the lap time shows. Reduced motion: only the tint.
 */
export const FastestLapSweep = () => (
  <span
    aria-hidden="true"
    data-fastest-sweep
    className="pointer-events-none absolute inset-0 overflow-hidden rounded-md">
    <m.span
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={FASTEST_LAP_TINT}
      className="absolute inset-0 bg-fastest/25"
    />
    <m.span
      initial={{ x: '-100%' }}
      animate={{ x: '100%' }}
      transition={FASTEST_LAP_SWEEP}
      className="absolute inset-0 bg-linear-to-r from-transparent via-fastest/70 to-transparent"
    />
  </span>
);
