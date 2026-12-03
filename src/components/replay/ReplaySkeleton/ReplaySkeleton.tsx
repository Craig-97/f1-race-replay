import { Skeleton } from '~/components/ui';
import { ControlsSkeleton } from '../ControlsSkeleton';
import { ReplayLayout } from '../ReplayLayout';
import { StatusSkeleton } from '../StatusSkeleton';
import { TowerSkeleton } from '../TowerSkeleton';

/* The replay screen while the race streams in (the page's static shell) */
export const ReplaySkeleton = () => (
  <div aria-busy="true" className="contents">
    <ReplayLayout
      header={
        <div className="flex flex-col items-start gap-1">
          <Skeleton className="h-5 w-48" />
          {/* The title's text-3xl line, from sm */}
          <Skeleton className="hidden h-[1.875rem] w-80 sm:block" />
        </div>
      }
      status={<StatusSkeleton />}
      map={<Skeleton className="aspect-[5/3] max-h-[60vh] w-full lg:aspect-auto lg:h-full" />}
      controls={<ControlsSkeleton />}
      tower={<TowerSkeleton />}
    />
  </div>
);
