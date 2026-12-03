import { Skeleton } from '~/components/ui';

/* The race header's layout while the race streams in */
export const RaceHeroSkeleton = () => (
  <div aria-busy="true" className="flex flex-col gap-6">
    <Skeleton className="h-5 w-32" />
    <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-10">
      <div className="flex flex-col items-start gap-4">
        <Skeleton className="h-4 w-40" />
        <div className="flex w-full flex-col gap-3">
          <Skeleton className="h-12 w-4/5 sm:h-[4.5rem]" />
          <Skeleton className="h-6 w-3/5" />
        </div>
        <Skeleton className="mt-2 h-12 w-44" />
      </div>
      <Skeleton className="h-52 w-full sm:h-72 md:h-80" />
    </div>
  </div>
);
