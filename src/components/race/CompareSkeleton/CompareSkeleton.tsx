import { Skeleton } from '~/components/ui';
import { ChartPanel } from '../ChartPanel';
import { COMPARE_PICKERS } from '../Compare/constants';
import { SECTION_HEADING } from '../constants';
import { GAP_HEIGHT, PACE_HEIGHT } from '../PaceComparison/constants';

/* The Compare tab's layout while it streams in: both pickers, then the race pace charts */
export const CompareSkeleton = () => (
  <section aria-busy="true" className="flex flex-col gap-10">
    <h2 className="sr-only">Compare</h2>
    <div className={COMPARE_PICKERS}>
      {['first', 'second'].map(side => (
        <Skeleton key={side} className="h-60 sm:h-35.5" />
      ))}
    </div>
    <div className="flex flex-col gap-4">
      <h3 className={SECTION_HEADING}>Race pace</h3>
      <ChartPanel>
        <Skeleton className="h-28 w-full" />
        <Skeleton className={`w-full ${GAP_HEIGHT}`} />
        <Skeleton className={`w-full ${PACE_HEIGHT}`} />
      </ChartPanel>
    </div>
  </section>
);
