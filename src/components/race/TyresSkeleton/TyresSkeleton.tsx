import { Skeleton } from '~/components/ui';
import { ChartPanel } from '~/components/ui';
import { cn } from '~/lib/cn';
import { TYRE_BAR, TYRE_ROW } from '../Tyres/constants';

// A full grid
const ROWS = 20;

/* The Tyres tab's layout while it streams in: the compounds, then a bar per driver */
export const TyresSkeleton = () => (
  <section aria-busy="true">
    <h2 className="sr-only">Tyres</h2>
    <ChartPanel>
      <div className="flex gap-5">
        {[1, 2].map(compound => (
          <Skeleton key={compound} className="h-6 w-20" />
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        {Array.from({ length: ROWS }, (_, index) => (
          <div key={index} className={TYRE_ROW}>
            <Skeleton className="h-4 w-12 sm:w-28" />
            <Skeleton className={cn('w-full', TYRE_BAR)} />
          </div>
        ))}
      </div>
      <Skeleton className="h-4 w-full" />
    </ChartPanel>
  </section>
);
