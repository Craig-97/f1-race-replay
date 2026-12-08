import { Skeleton } from '~/components/ui';

interface RaceStatusSkeletonProps {
  variant: 'tower' | 'bar';
}

/* RaceStatus while the replay loads, the same sizes: lap, status chip and the weather chip's row */
export const RaceStatusSkeleton = ({ variant }: RaceStatusSkeletonProps) =>
  variant === 'tower' ? (
    <div aria-hidden="true" className="flex h-14 items-center justify-between gap-3">
      <div className="flex flex-col gap-1">
        <Skeleton className="h-3 w-8" />
        <Skeleton className="h-9 w-20" />
      </div>
      <div className="flex flex-col items-end gap-1">
        <Skeleton className="h-7 w-40" shape="pill" />
        <Skeleton className="h-6 w-56" shape="pill" />
      </div>
    </div>
  ) : (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-7 w-16 sm:w-40" shape="pill" />
      </div>
      <Skeleton className="h-6 w-full max-w-80" shape="pill" />
    </div>
  );
