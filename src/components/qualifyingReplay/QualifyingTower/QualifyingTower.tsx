'use client';

import { useShallow } from 'zustand/react/shallow';
import { LayoutMotion } from '~/components/providers';
import { SegmentedControl, SegmentedOption } from '~/components/ui';
import { useHiddenCount } from '~/hooks';
import { cn } from '~/lib/cn';
import { goThrough, qualifyingOf } from '~/lib/qualifying';
import { TowerRow as Row } from '~/lib/replay';
import { GapMode, useReplayStore } from '~/state/replay';
import { TowerRow } from '../../replay/TowerRow';
import { STATUS_TAGS, statusTagClass } from '../../replay/TowerRow/gapLabel';
import { bestLabel } from './bestLabel';

const FIGURES: SegmentedOption<GapMode>[] = [
  { value: 'leader', label: 'Gap' },
  { value: 'time', label: 'Time' }
];

/* In the tyre's place: a car in its garage or stopped on track. Nothing once knocked out */
const rowEnd = ({ status, eliminated }: Row) => {
  if (status === 'running') return undefined;
  if (eliminated && status === 'out') {
    return (
      <span>
        <span className="sr-only">Knocked out</span>
      </span>
    );
  }
  return (
    <span className={cn(statusTagClass(status), 'px-0.5 py-0.5 text-center text-[10px]')}>
      {STATUS_TAGS[status]}
    </span>
  );
};

const EliminationLine = () => (
  <li className="flex shrink-0 items-center gap-2 text-[10px] leading-3.5 tracking-[0.08em] text-loss uppercase">
    <span aria-hidden="true" className="h-px flex-1 bg-loss/60" />
    Elimination zone
    <span aria-hidden="true" className="h-px flex-1 bg-loss/60" />
  </li>
);

/*
 * The drivers by their best time in the part, as `TimingTower` shows a race's running order. A line
 * marks who goes no further as it stands; drivers knocked out before are below it, dimmed.
 */
export const QualifyingTower = () => {
  const { rows, through, gapMode, setGapMode, focus, pinned, jumped, drivers } = useReplayStore(
    useShallow(s => ({
      rows: s.tower.rows,
      through: goThrough(qualifyingOf(s.timeline), s.tower.part ?? 0),
      gapMode: s.gapMode,
      setGapMode: s.setGapMode,
      focus: s.highlighted ?? s.pinned,
      pinned: s.pinned,
      jumped: s.jumped,
      drivers: s.timeline.drivers
    }))
  );
  const byNumber = new Map(drivers.map(driver => [driver.number, driver]));
  const hiddenCount = useHiddenCount();

  return (
    <div className="flex flex-1 flex-col gap-2">
      <SegmentedControl
        aria-label="Timing shown"
        value={gapMode}
        onValueChange={setGapMode}
        options={FIGURES}
        size="sm"
        fullWidth
        // As in the race's tower
        className="max-lg:[&_input]:scroll-mt-48"
      />
      <LayoutMotion>
        <ol key={hiddenCount} aria-label="Best times" className="flex flex-col gap-0.5 lg:flex-1">
          {rows.flatMap((row, index) => [
            through > 0 && index === through ? <EliminationLine key="line" /> : null,
            <TowerRow
              key={row.driver}
              row={row}
              driver={byNumber.get(row.driver)!}
              timing={bestLabel(row, gapMode)}
              end={rowEnd(row)}
              gone={row.eliminated ?? false}
              highlighted={focus === row.driver}
              pinned={pinned === row.driver}
              animate={!jumped}
            />
          ])}
        </ol>
      </LayoutMotion>
    </div>
  );
};
