import { Skeleton } from '~/components/ui';

/* The playback controls' layout while the replay loads: play, speeds, then the scrubber */
export const ControlsSkeleton = () => (
  <div aria-hidden="true" className="flex flex-wrap items-center gap-3 p-3">
    <Skeleton className="h-11 w-28" />
    <Skeleton className="h-11 w-56" />
    <Skeleton className="h-2 min-w-40 flex-1 basis-full sm:basis-0" shape="pill" />
  </div>
);
