import { Skeleton } from '~/components/ui';

/* The top bar's lap counter, race clock and status chip while the replay loads */
export const StatusSkeleton = () => (
  <div
    aria-hidden="true"
    className="flex h-7 items-center justify-between gap-3 sm:shrink-0 sm:justify-start sm:gap-4">
    <Skeleton className="h-5 w-16" />
    <Skeleton className="hidden h-5 w-36 lg:block" />
    <Skeleton className="h-7 w-16 sm:w-40" shape="pill" />
  </div>
);
