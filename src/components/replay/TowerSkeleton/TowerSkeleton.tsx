import { Skeleton } from '~/components/ui';

// A full grid: the most cars a race has had since 2023 (2026 has 22)
const ROWS = Array.from({ length: 20 }, (_, index) => index);

/* The timing tower's layout while the replay loads: the gap toggle and 20 rows */
export const TowerSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col gap-1 p-3">
    <Skeleton className="mb-2 h-10 w-full" />
    {ROWS.map(row => (
      <div key={row} className="flex h-9 items-center gap-3 px-2">
        <Skeleton className="h-4 w-5" />
        <Skeleton className="size-3" shape="pill" />
        <Skeleton className="h-4 w-10" />
        <Skeleton className="ml-auto h-4 w-14" />
        <Skeleton className="size-6" shape="pill" />
      </div>
    ))}
  </div>
);
