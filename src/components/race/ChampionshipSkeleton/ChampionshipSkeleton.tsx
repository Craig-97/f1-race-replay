import { Skeleton } from '~/components/ui';

// A full grid of drivers
const ROWS = 22;

/* The Championship tab's placeholder rows */
export const ChampionshipSkeleton = () => (
  <section aria-busy="true">
    <h2 className="sr-only">Championship</h2>
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
      {Array.from({ length: ROWS }, (_, index) => (
        <div key={index} className="border-b border-line px-4 py-3 last:border-0 sm:px-5">
          <Skeleton className="h-5" />
        </div>
      ))}
    </div>
  </section>
);
