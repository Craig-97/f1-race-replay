import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';
import { SECTION_HEADING } from '../constants';
import {
  PLACES,
  PODIUM_CARD,
  PODIUM_LIST,
  PODIUM_PHOTO,
  PODIUM_TEXT,
  PODIUM_TEXT_COLUMN
} from '../Podium/constants';

/*
 * The podium's layout while the result streams in. Each text row is one line (`h-lh`) of the
 * card's own text style, so the cards are exactly as tall as the real ones.
 */
export const PodiumSkeleton = () => (
  <section aria-busy="true" className="flex flex-col gap-5">
    <h2 className={SECTION_HEADING}>Podium</h2>
    <ol className={PODIUM_LIST}>
      {([1, 2, 3] as const).map(position => (
        <li key={position} className={cn(PODIUM_CARD, PLACES[position].order)}>
          <div className={PODIUM_TEXT_COLUMN}>
            <Skeleton className={cn('h-lh w-16', PODIUM_TEXT.place)} />
            <Skeleton className={cn('h-lh w-40 max-w-full', PODIUM_TEXT.name)} />
            <Skeleton className={cn('h-lh w-24', PODIUM_TEXT.line)} />
            <Skeleton className={cn('h-lh w-22', PODIUM_TEXT.line)} />
            <Skeleton className={cn('h-lh w-28', PODIUM_TEXT.line)} />
          </div>
          <div className={PODIUM_PHOTO}>
            <Skeleton className={cn('aspect-square sm:aspect-auto', PLACES[position].photo)} />
          </div>
        </li>
      ))}
    </ol>
  </section>
);
