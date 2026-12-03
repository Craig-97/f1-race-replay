import { Skeleton } from '~/components/ui';
import { SECTION_HEADING } from '../constants';

// A full grid
const ROWS = 20;

/* The classification table's layout while the result streams in */
export const ClassificationSkeleton = () => (
  <section aria-busy="true" className="flex flex-col gap-5">
    <h2 className={SECTION_HEADING}>Classification</h2>
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
      <div className="h-10 border-b border-line" />
      {Array.from({ length: ROWS }, (_, index) => (
        <div
          key={index}
          className="flex h-16 items-center gap-4 border-b border-line px-4 last:border-0 sm:h-[49px]">
          <Skeleton className="h-4 w-5" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="ml-auto h-4 w-20" />
          <Skeleton className="h-4 w-6" />
        </div>
      ))}
    </div>
  </section>
);
