import { Skeleton } from '~/components/ui';
import { ControlsSkeleton } from '../ControlsSkeleton';
import { ReplayLayout } from '../ReplayLayout';
import { LOADER_FRAME } from '../ReplayLoader/loaderFrame';
import { StatusSkeleton } from '../StatusSkeleton';
import { TowerSkeleton } from '../TowerSkeleton';

/* The replay screen while the race streams in (the page's static shell) */
export const ReplaySkeleton = () => (
  <div aria-busy="true" className="contents">
    <ReplayLayout
      header={
        <div className="flex flex-col items-start gap-1">
          <Skeleton className="h-5 w-36" />
          {/* The title's text-3xl line, from sm */}
          <Skeleton className="hidden h-[1.875rem] w-80 max-w-full sm:block" />
        </div>
      }
      status={<StatusSkeleton />}
      // The loader's frame, so nothing moves when it takes over
      map={
        <div className={LOADER_FRAME}>
          <Skeleton className="h-64 w-full sm:h-96 lg:h-full" />
        </div>
      }
      controls={<ControlsSkeleton />}
      tower={<TowerSkeleton />}
    />
  </div>
);
