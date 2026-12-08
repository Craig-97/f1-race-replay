import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';

interface RaceStatusSkeletonProps {
  variant: 'tower' | 'bar';
}

/* RaceStatus while the replay loads, the same sizes: lap and status chip, and on the bar the weather row */
export const RaceStatusSkeleton = ({ variant }: RaceStatusSkeletonProps) => (
  <div
    aria-hidden="true"
    className={cn('flex flex-col gap-2', variant === 'tower' && 'h-14 justify-center')}>
    <div className={cn('flex items-center justify-between gap-3', variant === 'bar' && 'h-8')}>
      {variant === 'tower' ? (
        <div className="flex flex-col gap-1">
          <Skeleton className="h-3 w-8" />
          <Skeleton className="h-8 w-20" />
        </div>
      ) : (
        <Skeleton className="h-7 w-24" />
      )}
      <Skeleton className="h-7 w-16 sm:w-40" shape="pill" />
    </div>
    {variant === 'bar' ? <Skeleton className="h-6 w-full max-w-80" shape="pill" /> : null}
  </div>
);
