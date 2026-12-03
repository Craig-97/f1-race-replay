import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';
import { CARD_SURFACE, CARD_TEXT } from '../RaceCard/constants';

/*
 * A race card's shape while the season streams in. Each text row is one line (`h-lh`) of the
 * card's own text style, so the skeleton is exactly as tall as a card with a one-line name.
 */
export const RaceCardSkeleton = () => (
  <li className={CARD_SURFACE}>
    <span className={cn('flex h-lh items-center justify-between', CARD_TEXT.meta)}>
      <Skeleton className="h-3 w-16" />
      <Skeleton className="h-4 w-12" />
    </span>
    <Skeleton className={cn('mt-3 h-lh w-4/5', CARD_TEXT.title)} />
    <Skeleton className={cn('mt-1 h-lh w-3/5', CARD_TEXT.meta)} />
    <Skeleton className="my-5 h-32 w-full" />
    <Skeleton className="mt-auto h-7 w-28" shape="pill" />
  </li>
);
