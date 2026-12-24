import { Skeleton } from '~/components/ui';
import { PAGE } from '../constants';
import { STATS } from '../DriverSeason/constants';

const FIGURES = 5;

/* A driver's season page's layout while it streams in */
export const DriverSeasonSkeleton = () => (
  <div aria-busy="true" className={PAGE}>
    <div className="flex flex-col gap-6">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-90 rounded-xl sm:h-79" />
      <div className={STATS}>
        {Array.from({ length: FIGURES }, (_, index) => (
          <Skeleton key={index} className="h-20 rounded-xl" />
        ))}
      </div>
    </div>
    <Skeleton className="h-96 rounded-xl" />
    <Skeleton className="h-280 rounded-xl" />
  </div>
);
