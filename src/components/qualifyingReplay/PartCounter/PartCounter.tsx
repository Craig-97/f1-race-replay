'use client';

import { useShallow } from 'zustand/react/shallow';
import { m, useReducedMotion } from 'motion/react';
import { formatTimeLeft, partName, qualifyingOf } from '~/lib/qualifying';
import { useReplayStore } from '~/state/replay';

/* The part of qualifying under way and the time left in it, in the lap counter's place: "Q2 8:12" */
export const PartCounter = () => {
  const { name, left } = useReplayStore(
    useShallow(s => ({
      name: partName(qualifyingOf(s.timeline), s.tower.part ?? 0),
      left: formatTimeLeft(s.tower.left ?? 0)
    }))
  );
  const reduceMotion = useReducedMotion();

  return (
    <p className="flex items-baseline gap-2.5 font-display whitespace-nowrap">
      <m.span
        key={name}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        className="text-2xl leading-none font-bold italic lg:text-4xl">
        {name}
      </m.span>
      <span className="text-xl leading-none text-muted tabular-nums lg:text-2xl">
        {left}
        <span className="sr-only"> left</span>
      </span>
    </p>
  );
};
