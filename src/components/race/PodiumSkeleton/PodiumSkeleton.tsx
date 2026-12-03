import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';
import { SECTION_HEADING } from '../constants';
import { PLACES, PODIUM_CARD, PODIUM_TEXT } from '../Podium/constants';

/*
 * The podium's layout while the result streams in. Each text row is one line (`h-lh`) of the
 * card's own text style, so the cards are exactly as tall as the real ones.
 */
export const PodiumSkeleton = () => (
  <section aria-busy="true" className="flex flex-col gap-5">
    <h2 className={SECTION_HEADING}>Podium</h2>
    <ol className="grid gap-4 sm:grid-cols-3 sm:items-end">
      {([1, 2, 3] as const).map(position => (
        <li
          key={position}
          className={cn(PODIUM_CARD, PLACES[position].order, PLACES[position].step)}>
          <div className="flex items-start justify-between gap-3">
            <Skeleton className={cn('h-lh w-16', PODIUM_TEXT.place)} />
            <span className={cn('box-content flex h-lh items-center pt-1', PODIUM_TEXT.time)}>
              <Skeleton className="h-4 w-20" />
            </span>
          </div>
          <Skeleton className={cn('mt-6 h-lh w-40', PODIUM_TEXT.name)} />
          <Skeleton className={cn('h-lh w-24', PODIUM_TEXT.team)} />
        </li>
      ))}
    </ol>
  </section>
);
