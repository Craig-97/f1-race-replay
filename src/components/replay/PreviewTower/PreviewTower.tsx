'use client';

import { useShallow } from 'zustand/react/shallow';
import { AnimatePresence } from 'motion/react';
import { LayoutMotion } from '~/components/providers';
import { useHiddenCount } from '~/hooks';
import { cn } from '~/lib/cn';
import { towerAt } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';
import { PreviewTowerRow } from '../PreviewTowerRow';
import { TOP } from './constants';

/* The top five of the running order at the preview's current moment */
export const PreviewTower = ({ className }: { className?: string }) => {
  const { rows, jumped, timeline } = useReplayStore(
    useShallow(s => ({ rows: s.tower.rows, jumped: s.jumped, timeline: s.timeline }))
  );
  const drivers = new Map(timeline.drivers.map(driver => [driver.number, driver]));
  // The order on the grid, as the tower shows it at the very start
  const grid = new Map(towerAt(timeline, 0).rows.map(row => [row.driver, row.position]));
  const hiddenCount = useHiddenCount();

  return (
    // Fresh rows after the page was hidden, in case that cut off a reorder
    <ol
      key={hiddenCount}
      aria-label="Top five"
      className={cn('relative flex flex-col gap-0.5', className)}>
      <LayoutMotion>
        <AnimatePresence mode="popLayout" initial={false} custom={!jumped}>
          {rows.slice(0, TOP).map(row => (
            <PreviewTowerRow
              key={row.driver}
              driver={drivers.get(row.driver)!}
              position={row.position}
              gridPosition={grid.get(row.driver)!}
              animate={!jumped}
            />
          ))}
        </AnimatePresence>
      </LayoutMotion>
    </ol>
  );
};
