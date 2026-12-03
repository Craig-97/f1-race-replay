'use client';

import { useShallow } from 'zustand/react/shallow';
import { useReplayStore } from '~/state/replay';

/* The leader's lap: "Lap 23 / 58" */
export const LapCounter = () => {
  const { lap, totalLaps } = useReplayStore(
    useShallow(s => ({ lap: s.tower.lap, totalLaps: s.timeline.totalLaps }))
  );

  return (
    <p className="font-display text-sm leading-5 font-semibold tracking-[0.06em] whitespace-nowrap uppercase">
      {/* Two digits wide from lap 1, so the counter doesn’t move at lap 10 */}
      Lap <span className="inline-block min-w-[2ch] text-right num">{lap}</span>
      <span className="text-muted"> / {totalLaps}</span>
    </p>
  );
};
