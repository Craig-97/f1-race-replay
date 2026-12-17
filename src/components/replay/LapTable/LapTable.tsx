'use client';

import { AnimatePresence } from 'motion/react';
import { LayoutMotion } from '~/components/providers';
import { cn } from '~/lib/cn';
import { DriverLaps } from '~/lib/replay';
import { LapTableRow } from '../LapTableRow';

const HEAD = 'pb-1.5 pl-2 text-[10px] font-normal tracking-[0.08em] text-faint uppercase';
const TIME_HEAD = cn(HEAD, 'text-right');

interface LapTableProps {
  laps: Pick<DriverLaps, 'live' | 'laps'>;
  /* False on a long seek: rows appear without moving */
  animate: boolean;
}

/*
 * The driver's laps, newest first: the lap in progress on top, then every completed lap ("No laps
 * yet." before the first). The header row sticks to the top of the scrolling area it sits in.
 */
export const LapTable = ({ laps: { live, laps }, animate }: LapTableProps) => {
  if (!live && laps.length === 0) {
    return <p className="py-2 text-sm text-muted">No laps yet.</p>;
  }

  return (
    <table className="w-full table-fixed text-sm">
      <caption className="sr-only">Laps</caption>
      <colgroup>
        <col className="w-[22%]" />
        <col />
        <col />
        <col />
        <col className="w-[26%]" />
      </colgroup>
      <thead className="sticky top-0 z-1 bg-row">
        <tr>
          <th scope="col" className={cn(HEAD, 'pl-0 text-left')}>
            Lap
          </th>
          <th scope="col" className={TIME_HEAD}>
            S1
          </th>
          <th scope="col" className={TIME_HEAD}>
            S2
          </th>
          <th scope="col" className={TIME_HEAD}>
            S3
          </th>
          <th scope="col" className={TIME_HEAD}>
            Time
          </th>
        </tr>
      </thead>
      <tbody>
        {/* Rows already there when the panel opens don't move; later ones slide in */}
        <LayoutMotion>
          <AnimatePresence initial={false}>
            {/* One list, so the live row keeps its key (the lap) as it becomes a completed one */}
            {[...(live ? [live] : []), ...laps].map(row => (
              <LapTableRow key={row.lap} row={row} live={row === live} animate={animate} />
            ))}
          </AnimatePresence>
        </LayoutMotion>
      </tbody>
    </table>
  );
};
