import { Skeleton } from '~/components/ui';
import { ControlsSkeleton } from '../ControlsSkeleton';
import { RaceStatusSkeleton } from '../RaceStatusSkeleton';
import { ReplayLayout } from '../ReplayLayout';
import { LOADER_FRAME } from '../ReplayLoader/loaderFrame';
import { TowerSkeleton } from '../TowerSkeleton';

/* The replay screen while the race streams in (the page's static shell) */
export const ReplaySkeleton = ({ qualifying }: { qualifying?: boolean }) => (
  <div aria-busy="true" className="contents">
    <ReplayLayout
      header={
        // The header's one line: the back link, then the title and the round, from sm
        <div className="flex items-center gap-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="hidden h-7 w-20 sm:block" />
          <Skeleton className="hidden h-5 w-36 sm:block" />
        </div>
      }
      statusBar={<RaceStatusSkeleton variant="bar" />}
      towerHeader={<RaceStatusSkeleton variant="tower" />}
      // The loader's frame, so nothing moves when it takes over
      map={
        <div className={LOADER_FRAME}>
          <Skeleton className="h-64 w-full sm:h-96 lg:h-full" />
        </div>
      }
      controls={<ControlsSkeleton />}
      tower={<TowerSkeleton qualifying={qualifying} />}
      qualifying={qualifying}
    />
  </div>
);
