import { Skeleton } from '~/components/ui';
import { CARD_SURFACE } from '../RaceCard/constants';

/* A race card's shape while the season streams in */
export const RaceCardSkeleton = () => (
  <li className={CARD_SURFACE}>
    <span className="flex items-center justify-between">
      <Skeleton className="h-3 w-16" />
      <Skeleton className="h-4 w-12" />
    </span>
    <Skeleton className="mt-3 h-7 w-4/5" />
    <Skeleton className="mt-2 h-4 w-3/5" />
    <Skeleton className="my-5 h-32 w-full" />
    <Skeleton className="mt-auto h-7 w-28" shape="pill" />
  </li>
);
