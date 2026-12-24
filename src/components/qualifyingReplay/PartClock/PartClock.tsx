'use client';

import { useShallow } from 'zustand/react/shallow';
import { m, useTransform } from 'motion/react';
import { clockAt } from '~/lib/qualifying';
import { useReplayStore } from '~/state/replay';

/*
 * The time left in the part, in the race clock's place by the controls. Written straight from the
 * clock motion value, as `RaceClock`.
 */
export const PartClock = () => {
  const { clock, timeline } = useReplayStore(
    useShallow(s => ({ clock: s.clock, timeline: s.timeline }))
  );
  const left = useTransform(clock, time => clockAt(timeline, time).left);

  return (
    <p className="text-sm whitespace-nowrap text-muted">
      <span className="sr-only">Time left: </span>
      <m.span className="num">{left}</m.span>
    </p>
  );
};
