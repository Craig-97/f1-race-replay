'use client';

import { useShallow } from 'zustand/react/shallow';
import { motion, useTransform } from 'motion/react';
import { cn } from '~/lib/cn';
import { raceClockParts } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';

/*
 * Time since lights out ("0:41:07"; "Lights out in 0:08" before). Written straight from the
 * clock motion value, so it ticks every second at 1× without React rendering.
 */
export const RaceClock = ({ className }: { className?: string }) => {
  const { clock, lightsOut } = useReplayStore(
    useShallow(s => ({ clock: s.clock, lightsOut: s.timeline.lightsOut }))
  );
  const parts = useTransform(clock, t => raceClockParts(Math.floor(t - lightsOut)));
  // "Lights out in " in the body font, the figures in mono
  const words = useTransform(parts, ({ words }) => words);
  const figures = useTransform(parts, ({ figures }) => figures);

  return (
    <p className={cn('text-sm whitespace-nowrap text-muted', className)}>
      <span className="sr-only">Race clock: </span>
      <motion.span>{words}</motion.span>
      <motion.span className="num">{figures}</motion.span>
    </p>
  );
};
