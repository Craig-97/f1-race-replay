import { Skeleton } from '~/components/ui';

// A full grid: 20 cars (2026 has 22)
const ROWS = Array.from({ length: 20 }, (_, index) => index);

/*
 * The timing tower's layout while the replay loads, row for row the same as TimingTower: the
 * gap toggle (46px) and 36px rows on the same grid
 */
export const TowerSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col gap-3 p-3">
    <Skeleton className="h-[2.875rem] w-full rounded-lg" />
    <div className="flex flex-col gap-0.5">
      {ROWS.map(row => (
        <div
          key={row}
          className="grid h-9 grid-cols-[1.75rem_0.625rem_minmax(0,1fr)_auto_1.5rem] items-center gap-2.5 px-2">
          <Skeleton className="h-4 w-4 justify-self-end" />
          <Skeleton className="size-2.5" shape="pill" />
          <Skeleton className="h-4 w-10" />
          <Skeleton className="h-4 w-12" />
          <Skeleton className="size-6" shape="pill" />
        </div>
      ))}
    </div>
  </div>
);
