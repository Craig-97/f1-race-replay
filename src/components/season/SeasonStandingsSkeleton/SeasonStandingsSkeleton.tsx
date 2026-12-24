import { Skeleton } from '~/components/ui';
import { CHART_HEIGHT, PAGE } from '../constants';

/* The standings page's layout while it streams in */
export const SeasonStandingsSkeleton = () => (
  <div aria-busy="true" className={PAGE}>
    <div className="flex flex-col gap-6">
      <Skeleton className="h-5 w-32" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-12 w-80 max-w-full sm:h-[4.5rem] sm:w-[34rem]" />
        <Skeleton className="h-7 w-72 max-w-full" />
      </div>
      <div className="flex border-b border-line pt-2 pb-3">
        <Skeleton className="h-5 w-full max-w-72" />
      </div>
    </div>
    <div className="flex flex-col gap-4">
      <Skeleton className="h-11.5 w-full rounded-lg sm:w-80" />
      <div className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-4 sm:p-6">
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className={CHART_HEIGHT} />
        <Skeleton className="h-20 w-full" />
      </div>
    </div>
    <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Skeleton className="h-280 rounded-xl" />
      <Skeleton className="h-160 rounded-xl max-lg:hidden" />
    </div>
  </div>
);
