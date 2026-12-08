'use client';

import { useShallow } from 'zustand/react/shallow';
import { useReplayStore } from '~/state/replay';

interface LapCounterProps {
  /*
   * sm: "LAP 23 / 58", small. lg: the figures big, with "LAP" over them from `lg` (the tower
   * header) and beside them below (the bar above the map, where they are smaller)
   */
  size?: 'sm' | 'lg';
}

/* The leader's lap: "Lap 23 / 58" */
export const LapCounter = ({ size = 'sm' }: LapCounterProps) => {
  const { lap, totalLaps } = useReplayStore(
    useShallow(s => ({ lap: s.tower.lap, totalLaps: s.timeline.totalLaps }))
  );

  if (size === 'lg') {
    return (
      <p className="font-display whitespace-nowrap">
        <span className="sr-only">
          Lap {lap} of {totalLaps}
        </span>
        <span aria-hidden="true" className="flex items-baseline gap-2 lg:block">
          <span className="eyebrow leading-4 lg:block">Lap</span>
          {/* Two digits wide from lap 1, so the counter doesn’t move at lap 10 */}
          <span className="inline-block min-w-[2ch] text-right text-2xl leading-none font-bold italic tabular-nums lg:text-4xl">
            {lap}
          </span>
          <span className="text-base text-muted lg:text-lg">/{totalLaps}</span>
        </span>
      </p>
    );
  }

  return (
    <p className="font-display text-sm leading-5 font-semibold tracking-[0.06em] whitespace-nowrap uppercase">
      {/* Two digits wide from lap 1, so the counter doesn’t move at lap 10 */}
      Lap <span className="inline-block min-w-[2ch] text-right num">{lap}</span>
      <span className="text-muted"> / {totalLaps}</span>
    </p>
  );
};
