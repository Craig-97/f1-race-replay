'use client';

import { useShallow } from 'zustand/react/shallow';
import { LayoutMotion } from '~/components/providers';
import { SegmentedControl, SegmentedOption } from '~/components/ui';
import { useFastestLapFlash, useHiddenCount } from '~/hooks';
import { GapMode, useReplayStore } from '~/state/replay';
import { TowerRow } from '../TowerRow';
import { gapLabel } from '../TowerRow/gapLabel';

const GAP_MODES: SegmentedOption<GapMode>[] = [
  { value: 'interval', label: 'Interval' },
  { value: 'leader', label: 'Leader' },
  { value: 'tyres', label: 'Tyres' },
  { value: 'places', label: 'Places' }
];

/*
 * The running order at the replay's current moment, refreshed with the store's tower view (4 times
 * a second at most, only on change), under the race status header. Interval shows the gap to the
 * car ahead, Leader the gap to the leader, Tyres the laps on them and Places those gained or lost
 * since the grid. A new fastest lap lights up its row and shows its time there. A row opens its driver's panel (`DriverPanel`, which
 * also handles Escape).
 */
export const TimingTower = () => {
  const { rows, lap, gapMode, setGapMode, highlighted, pinned, jumped, drivers, bestLap } =
    useReplayStore(
      useShallow(s => ({
        rows: s.tower.rows,
        lap: s.tower.lap,
        gapMode: s.gapMode,
        setGapMode: s.setGapMode,
        highlighted: s.highlighted,
        pinned: s.pinned,
        jumped: s.jumped,
        drivers: s.timeline.drivers,
        bestLap: s.timeline.bestLap[s.tower.sectorsShown - 1] ?? Infinity
      }))
    );
  const byNumber = new Map(drivers.map(driver => [driver.number, driver]));
  const focus = highlighted ?? pinned;
  const hiddenCount = useHiddenCount();
  const newFastest = useFastestLapFlash(bestLap, {
    driver: rows.find(row => row.fastest)?.driver ?? null,
    enabled: !jumped
  });

  return (
    <div className="flex flex-1 flex-col gap-2">
      <SegmentedControl
        aria-label="Timing shown"
        value={gapMode}
        onValueChange={setGapMode}
        options={GAP_MODES}
        size="sm"
        fullWidth
        // Clear of the controls stuck to the top on phones when focus scrolls here (the hidden
        // radio sits halfway down its label, so it needs more room than a row)
        className="max-lg:[&_input]:scroll-mt-48"
      />
      {/* Fresh rows after the page was hidden, in case that cut off a reorder */}
      <LayoutMotion>
        <ol
          key={hiddenCount}
          aria-label="Running order"
          className="flex flex-col gap-0.5 lg:flex-1">
          {rows.map(row => (
            <TowerRow
              key={row.driver}
              row={row}
              driver={byNumber.get(row.driver)!}
              timing={gapLabel(row, { mode: gapMode, lap })}
              gone={row.status === 'out' || row.status === 'dsq'}
              highlighted={focus === row.driver}
              pinned={pinned === row.driver}
              animate={!jumped}
              newFastest={newFastest?.driver === row.driver ? newFastest : undefined}
            />
          ))}
        </ol>
      </LayoutMotion>
    </div>
  );
};
