import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';
import { SECTION_HEADING } from '../constants';
import { PLACES, PODIUM_CARD } from '../Podium/constants';

/* The podium's layout while the result streams in */
export const PodiumSkeleton = () => (
  <section aria-busy="true" className="flex flex-col gap-5">
    <h2 className={SECTION_HEADING}>Podium</h2>
    <ol className="grid gap-4 sm:grid-cols-3 sm:items-end">
      {([1, 2, 3] as const).map(position => (
        <li
          key={position}
          className={cn(PODIUM_CARD, PLACES[position].order, PLACES[position].step)}>
          <div className="flex items-start justify-between">
            <Skeleton className="h-12 w-16 sm:h-[3.75rem]" />
            <Skeleton className="h-4 w-20" />
          </div>
          <Skeleton className="mt-6 h-7 w-40" />
          <Skeleton className="mt-1 h-5 w-24" />
        </li>
      ))}
    </ol>
  </section>
);
