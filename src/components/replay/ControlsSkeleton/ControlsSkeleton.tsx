import { Skeleton } from '~/components/ui';
import { ControlsLayout } from '../ControlsLayout';

/* The playback controls while the replay loads, in their layout: Play, speeds, scrubber, clock */
export const ControlsSkeleton = () => (
  <div aria-hidden="true">
    <ControlsLayout
      play={<Skeleton className="h-11 w-11 shrink-0 sm:w-32" />}
      speed={<Skeleton className="h-[46px] min-w-0 flex-1 sm:w-80 sm:flex-none @3xl:w-64" />}
      scrubber={
        <div className="flex h-11 items-center px-[3px]">
          <Skeleton className="h-3 w-full" shape="pill" />
        </div>
      }
      moments={<Skeleton className="h-7 w-44 @3xl:h-11 @3xl:w-22" />}
      clock={<Skeleton className="h-4 w-28 @3xl:w-16" />}
    />
  </div>
);
