import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';
import { CELL, CODE, DRIVER, GRID_LINE, TABLE, WIDE_ONLY } from '../Classification/constants';
import { PracticeHead } from '../PracticeHead';
import { TIME_CELL } from '../Qualifying/constants';

// A full grid
const ROWS = 20;

/* The practice table's layout while it streams in: the real headers, a placeholder per cell */
export const PracticeSkeleton = () => (
  <section aria-busy="true">
    <h2 className="sr-only">Practice</h2>
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
      <table aria-hidden="true" className={TABLE}>
        <PracticeHead />
        <tbody>
          {Array.from({ length: ROWS }, (_, index) => (
            <tr key={index} className="border-b border-line last:border-0">
              <td className={CELL}>
                <Skeleton className="h-lh w-5" />
              </td>
              <td className={CELL}>
                <span className={DRIVER}>
                  <Skeleton className="h-4 w-1" />
                  <span className={CODE}>
                    <Skeleton className="h-4 w-full" />
                  </span>
                  <Skeleton className="h-lh w-20 sm:w-32" />
                </span>
                <span className={GRID_LINE}>
                  <Skeleton className="h-lh w-10" />
                </span>
              </td>
              <td className={TIME_CELL}>
                <Skeleton className="ml-auto h-lh w-16" />
              </td>
              <td className={cn(TIME_CELL, 'max-sm:pr-5')}>
                <Skeleton className="ml-auto h-lh w-12" />
              </td>
              <td className={cn(TIME_CELL, WIDE_ONLY)}>
                <Skeleton className="ml-auto h-lh w-5" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);
