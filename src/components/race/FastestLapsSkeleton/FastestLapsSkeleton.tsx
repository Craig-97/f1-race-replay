import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';
import { CODE, DRIVER, TABLE } from '../Classification/constants';
import { LAP_CELL, SECOND_LINE, TYRE, WIDE_ONLY } from '../FastestLaps/constants';
import { FastestLapsHead } from '../FastestLapsHead';

// A full grid
const ROWS = 20;

// One line of its text's style, so a row is exactly as tall as a real one
const LINE = 'h-lh';

// The columns from lg only, with each figure's width: Gap and the three sectors
const FIGURES = ['gap', 's1', 's2', 's3'];

/*
 * The fastest laps table's layout while the laps stream in: the real table, headers and cells,
 * with a placeholder in each cell sized like its content.
 */
export const FastestLapsSkeleton = () => (
  <section aria-busy="true">
    <h2 className="sr-only">Fastest laps</h2>
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
      <table aria-hidden="true" className={TABLE}>
        <FastestLapsHead />
        <tbody>
          {Array.from({ length: ROWS }, (_, index) => (
            <tr key={index} className="border-b border-line last:border-0">
              <td className={LAP_CELL}>
                <Skeleton className={cn(LINE, 'w-5')} />
              </td>
              <td className={LAP_CELL}>
                <span className={DRIVER}>
                  <Skeleton className="h-4 w-1" />
                  <span className={CODE}>
                    <Skeleton className="h-4 w-full" />
                  </span>
                  {/* Surname below lg, full name from it */}
                  <Skeleton className={cn(LINE, 'w-20 lg:hidden')} />
                  <Skeleton className={cn(LINE, 'w-32', WIDE_ONLY)} />
                </span>
                <span className={cn(SECOND_LINE, 'block')}>
                  <Skeleton className={cn(LINE, 'w-36')} />
                </span>
              </td>
              <td className={cn(LAP_CELL, WIDE_ONLY)}>
                <Skeleton className={cn(LINE, 'ml-auto w-5')} />
              </td>
              <td className={LAP_CELL}>
                <Skeleton className={cn(LINE, 'ml-auto w-16')} />
                <span className={cn(SECOND_LINE, 'block')}>
                  <Skeleton className={cn(LINE, 'ml-auto w-10')} />
                </span>
              </td>
              {FIGURES.map(figure => (
                <td key={figure} className={cn(LAP_CELL, WIDE_ONLY)}>
                  <Skeleton className={cn(LINE, 'ml-auto w-12')} />
                </td>
              ))}
              <td className={LAP_CELL}>
                <span className={TYRE}>
                  <Skeleton shape="pill" className="size-6" />
                  <Skeleton className={cn(LINE, 'w-14', WIDE_ONLY)} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);
