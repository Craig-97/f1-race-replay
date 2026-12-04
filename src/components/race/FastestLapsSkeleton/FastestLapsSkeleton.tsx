import { Skeleton } from '~/components/ui';

// A full grid
const ROWS = 20;

/* The Fastest laps tab's placeholder rows */
export const FastestLapsSkeleton = () => (
  <section aria-busy="true">
    <h2 className="sr-only">Fastest laps</h2>
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
      {Array.from({ length: ROWS }, (_, index) => (
        <div key={index} className="border-b border-line px-4 py-3 last:border-0 sm:px-5">
          <Skeleton className="h-5" />
        </div>
      ))}
    </div>
  </section>
);
