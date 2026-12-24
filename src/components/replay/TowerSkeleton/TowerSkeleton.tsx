import { Skeleton } from '~/components/ui';

// A full grid: 20 cars (2026 has 22)
const ROWS = Array.from({ length: 20 }, (_, index) => index);

/*
 * The timing tower's layout while the replay loads, row for row the same as TimingTower: the
 * gap toggle (32px) and rows on the same grid, 36px on phones and sharing the free height from
 * 28px to 36px on desktop. Qualifying's has the elimination line's height too
 */
export const TowerSkeleton = ({ qualifying }: { qualifying?: boolean }) => (
  <div aria-hidden="true" className="flex flex-1 flex-col gap-2">
    <Skeleton className="h-8 w-full rounded-lg" />
    <div className="flex flex-col gap-0.5 lg:flex-1">
      {ROWS.map(row => (
        <div
          key={row}
          className="grid h-9 grid-cols-[2rem_0.625rem_minmax(0,1fr)_4.75rem_1.5rem] items-center gap-2.5 rounded-md bg-bar pr-2 pl-0 lg:h-auto lg:max-h-9 lg:min-h-7 lg:flex-1">
          <Skeleton className="self-stretch rounded-l-md rounded-r-none bg-bar-end" />
          <Skeleton className="size-2.5" shape="pill" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-12 justify-self-end" />
          <Skeleton className="size-6" shape="pill" />
        </div>
      ))}
      {qualifying ? <div className="h-3.5 shrink-0" /> : null}
    </div>
  </div>
);
