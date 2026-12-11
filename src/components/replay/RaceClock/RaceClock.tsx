'use client';

import { useShallow } from 'zustand/react/shallow';
import { motion, useTransform } from 'motion/react';
import { cn } from '~/lib/cn';
import { raceClockParts } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';

interface RaceClockProps {
  className?: string;
  /* Figures only, "−0:08" before the start, for a box sized to the race time; the full words stay for screen readers */
  compact?: boolean;
}

/*
 * Time since lights out ("0:41:07"; "Lights out in 0:08" before). Written straight from the
 * clock motion value, so it ticks every second at 1× without React rendering.
 */
export const RaceClock = ({ className, compact = false }: RaceClockProps) => {
  const { clock, lightsOut } = useReplayStore(
    useShallow(s => ({ clock: s.clock, lightsOut: s.timeline.lightsOut }))
  );
  const parts = useTransform(clock, t => raceClockParts(Math.floor(t - lightsOut)));
  // "Lights out in " in the body font, the figures in mono
  const words = useTransform(parts, ({ words }) => words);
  const figures = useTransform(parts, ({ figures }) => figures);
  const short = useTransform(parts, ({ short }) => short);
  const spoken = useTransform(parts, ({ words, figures }) => words + figures);

  return (
    <p className={cn('text-sm whitespace-nowrap text-muted', className)}>
      <span className="sr-only">Race clock: </span>
      {compact ? (
        <>
          <motion.span className="sr-only">{spoken}</motion.span>
          <motion.span aria-hidden="true" className="num">
            {short}
          </motion.span>
        </>
      ) : (
        <>
          <motion.span>{words}</motion.span>
          <motion.span className="num">{figures}</motion.span>
        </>
      )}
    </p>
  );
};
