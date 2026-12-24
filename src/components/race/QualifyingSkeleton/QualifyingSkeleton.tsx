import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';
import { CELL, CODE, DRIVER, TABLE, WIDE_ONLY } from '../Classification/constants';
import { TIME_CELL } from '../Qualifying/constants';
import { QualifyingHead } from '../QualifyingHead';

// A full grid
const ROWS = 20;

/* The qualifying table's layout while it streams in: the real headers, a placeholder per cell */
export const QualifyingSkeleton = ({ sprint = false }: { sprint?: boolean }) => (
  <section aria-busy="true">
    <h2 className="sr-only">{sprint ? 'Sprint qualifying' : 'Qualifying'}</h2>
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
      <table aria-hidden="true" className={TABLE}>
        <QualifyingHead sprint={sprint} />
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
                  <Skeleton className="h-lh w-16 sm:w-32" />
                </span>
              </td>
              {[1, 2, 3].map(session => (
                <td key={session} className={cn(TIME_CELL, WIDE_ONLY)}>
                  <Skeleton className="ml-auto h-lh w-18" />
                </td>
              ))}
              <td className={cn(TIME_CELL, 'sm:hidden')}>
                <Skeleton className="ml-auto h-lh w-16" />
              </td>
              <td className={TIME_CELL}>
                <Skeleton className="ml-auto h-lh w-12" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);
