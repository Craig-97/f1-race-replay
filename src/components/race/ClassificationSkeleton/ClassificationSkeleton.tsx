import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';
import { CELL, CODE, DRIVER, GRID_LINE, TABLE, WIDE_ONLY } from '../Classification/constants';
import { ClassificationHead } from '../ClassificationHead';

// A full grid
const ROWS = 20;

// One line of the table's text, so a row is exactly as tall as a real one
const LINE = 'h-lh';

/*
 * The classification table's layout while the result streams in: the real table, headers and
 * cells, with a placeholder in each cell sized like its content.
 */
export const ClassificationSkeleton = ({ title = 'Classification' }: { title?: string }) => (
  <section aria-busy="true">
    <h2 className="sr-only">{title}</h2>
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
      <table aria-hidden="true" className={TABLE}>
        <ClassificationHead />
        <tbody>
          {Array.from({ length: ROWS }, (_, index) => (
            <tr key={index} className="border-b border-line last:border-0">
              <td className={CELL}>
                <Skeleton className={cn(LINE, 'w-5')} />
              </td>
              <td className={CELL}>
                <span className={DRIVER}>
                  <Skeleton className="h-4 w-1" />
                  <span className={CODE}>
                    <Skeleton className="h-4 w-full" />
                  </span>
                  {/* Surname at 375px, full name from sm up */}
                  <Skeleton className={cn(LINE, 'w-20 sm:hidden')} />
                  <Skeleton className={cn(LINE, 'w-32 max-sm:hidden')} />
                </span>
                <span className={GRID_LINE}>
                  <Skeleton className={cn(LINE, 'w-16')} />
                </span>
              </td>
              <td className={cn(CELL, WIDE_ONLY)}>
                <Skeleton className={cn(LINE, 'w-28')} />
              </td>
              <td className={cn(CELL, WIDE_ONLY)}>
                <Skeleton className={cn(LINE, 'w-12')} />
              </td>
              <td className={cn(CELL, WIDE_ONLY)}>
                <Skeleton className={cn(LINE, 'ml-auto w-6')} />
              </td>
              <td className={CELL}>
                <Skeleton className={cn(LINE, 'ml-auto w-22')} />
              </td>
              <td className={CELL}>
                <Skeleton className={cn(LINE, 'ml-auto w-5')} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);
