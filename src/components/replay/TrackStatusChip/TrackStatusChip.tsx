'use client';

import { motion, useReducedMotion } from 'motion/react';
import { cn } from '~/lib/cn';
import { TRACK_STATUS_LABELS, TrackStatus } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';

const COLOURS: Record<TrackStatus, string> = {
  green: 'bg-flag-green/15 text-flag-green',
  sc: 'bg-flag-yellow text-bg',
  vsc: 'bg-flag-yellow text-bg',
  red: 'bg-flag-red text-white',
  chequered: 'bg-flag-chequered text-bg'
};

/*
 * The track status at the replay's moment: Green, Safety Car, Virtual Safety Car, Red flag or
 * Chequered flag, in its flag's colour. A new status fades in as the colour changes (instant
 * with reduced motion).
 */
export const TrackStatusChip = () => {
  const status = useReplayStore(s => s.tower.trackStatus);
  const reduceMotion = useReducedMotion();

  return (
    <p
      role="status"
      className={cn(
        // From sm, wide enough for the longest status, so a change moves nothing beside it
        'inline-flex h-7 items-center justify-center rounded-full px-3 font-display text-xs font-semibold tracking-[0.08em] whitespace-nowrap uppercase transition-colors duration-200 ease-out sm:w-40',
        COLOURS[status]
      )}>
      <span className="sr-only">Track status: </span>
      <motion.span
        key={status}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}>
        {TRACK_STATUS_LABELS[status]}
      </motion.span>
    </p>
  );
};
