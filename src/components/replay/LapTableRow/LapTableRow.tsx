'use client';

import { m, useReducedMotion } from 'motion/react';
import { SectorTime } from '~/components/ui';
import { DRIVER_PANEL_SWITCH_FADE, LAP_ROW_ENTER_SPRING, TOWER_REORDER_SPRING } from '~/constants';
import { cn } from '~/lib/cn';
import { LapCell, LapRow } from '~/lib/replay';

interface LapTableRowProps {
  row: LapRow;
  /* The lap in progress: a live dot, and cells that fill in as sectors end */
  live: boolean;
  /* False on a long seek, and for the rows already there when the panel opens */
  animate: boolean;
}

// Room before each time, so neighbouring times never run together in a narrow panel
const CELL = 'py-1.5 pl-2 text-right tabular-nums';

// Qualifying only
const TAGS = {
  out: { label: 'Out lap', className: 'text-xs text-faint' },
  deleted: { label: 'Deleted', className: 'text-xs text-loss' }
};

/* A time that hasn't happened yet (the live lap's later sectors) */
const NotYet = () => (
  <span aria-hidden="true" className="text-faint">
    ·
  </span>
);

/* A cell that has shown: in the live row it fades in as its sector ends */
const Shown = ({ cell, kind, fade }: { cell: LapCell; kind: 'sector' | 'lap'; fade: boolean }) => (
  <m.span
    initial={fade ? { opacity: 0 } : false}
    animate={{ opacity: 1 }}
    transition={DRIVER_PANEL_SWITCH_FADE}>
    <SectorTime seconds={cell.time} mark={cell.mark} kind={kind} />
  </m.span>
);

/*
 * One lap in the driver panel: lap number (a live dot on the lap in progress, a PIT tag on a lap
 * the car went into the pit lane), the three sectors and the lap time. The row keeps its key
 * (the lap) as it goes from live to completed, so it stays in place while the new live row
 * slides in above it.
 */
export const LapTableRow = ({ row, live, animate }: LapTableRowProps) => {
  const reduceMotion = useReducedMotion();
  const moving = animate && !reduceMotion;

  return (
    <m.tr
      layout={moving ? 'position' : false}
      initial={animate ? { y: -6, opacity: 0 } : false}
      animate={{ y: 0, opacity: 1 }}
      transition={{
        ...TOWER_REORDER_SPRING,
        y: LAP_ROW_ENTER_SPRING,
        opacity: DRIVER_PANEL_SWITCH_FADE
      }}
      className="border-t border-line text-muted first:border-0">
      <th scope="row" className="py-1.5 pr-1 text-left font-normal">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className={cn('tabular-nums', live && 'text-text')}>{row.lap}</span>
          {live ? (
            <span className="inline-flex items-center">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-signal" />
              <span className="sr-only"> in progress</span>
            </span>
          ) : null}
          {row.tag ? <span className={TAGS[row.tag].className}>{TAGS[row.tag].label}</span> : null}
          {row.pitted ? (
            <span className="rounded-sm bg-text px-1 py-px font-display text-[10px] leading-none font-bold tracking-[0.08em] text-bg">
              PIT
            </span>
          ) : null}
        </span>
      </th>
      {row.sectors.map((cell, sector) => (
        <td key={sector} className={CELL}>
          {cell ? <Shown cell={cell} kind="sector" fade={live && animate} /> : <NotYet />}
        </td>
      ))}
      <td className={cn(CELL, row.tag === 'deleted' && 'line-through')}>
        {row.time ? <Shown cell={row.time} kind="lap" fade={false} /> : <NotYet />}
      </td>
    </m.tr>
  );
};
