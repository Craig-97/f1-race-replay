import { Skeleton } from '~/components/ui';
import { ClassificationSkeleton } from '../ClassificationSkeleton';

/* `SprintResult`'s layout: the line about it, wrapping as it does, the replay link, the table */
export const SprintResultSkeleton = () => (
  <div className="flex flex-col gap-6">
    <div aria-hidden="true" className="flex flex-wrap items-center justify-between gap-4">
      {/* The longest date, so it takes the same lines */}
      <p className="relative text-pretty text-transparent select-none">
        The sprint on 30 September 2026, a short race for points.
        <Skeleton className="absolute inset-0" />
      </p>
      <Skeleton className="h-11 w-52" />
    </div>
    <ClassificationSkeleton title="Sprint" />
  </div>
);
