import { Skeleton } from '~/components/ui';
import { RaceCardSkeleton } from '../RaceCardSkeleton';
import { GRID, INTRO } from '../SeasonCalendar/constants';

// Enough to fill the first screen at every width
const CARDS = 8;

/* The season calendar's layout while it streams in: real intro, placeholder heading and cards */
export const CalendarSkeleton = () => (
  <div
    aria-busy="true"
    className="page-container flex flex-col gap-8 pt-10 pb-16 sm:gap-10 sm:pt-14 sm:pb-24">
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-12 w-72 max-w-full sm:h-[4.5rem] sm:w-[28rem]" />
        <p className="text-lg text-pretty text-muted">{INTRO}</p>
        <Skeleton className="mt-2 h-11 w-32" />
      </div>
      <div className="flex border-b border-line pt-2 pb-3">
        <Skeleton className="h-5 w-full max-w-72" />
      </div>
    </div>
    <ol className={GRID}>
      {Array.from({ length: CARDS }, (_, index) => (
        <RaceCardSkeleton key={index} />
      ))}
    </ol>
  </div>
);
