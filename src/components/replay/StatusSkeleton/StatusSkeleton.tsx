import { Skeleton } from '~/components/ui';

/* The top bar's lap counter, race clock and status chip while the replay loads */
export const StatusSkeleton = () => (
  <div aria-hidden="true" className="flex shrink-0 items-center gap-3 sm:gap-4">
    <Skeleton className="h-5 w-20" />
    <Skeleton className="hidden h-5 w-16 lg:block" />
    <Skeleton className="h-7 w-20" shape="pill" />
  </div>
);
