import Link from 'next/link';
import { Entrance, EntranceItem } from '~/components/ui';
import { ROUTES } from '~/constants';
import { formatLocalDate, Race } from '~/lib/season';

interface ReplayHeaderProps {
  race: Race;
  slug: string;
}

/*
 * The replay's top bar: back to the race page, then the page title. On phones the back link
 * names the race and the title is for screen readers only, to keep the bar compact.
 */
export const ReplayHeader = ({ race, slug }: ReplayHeaderProps) => (
  <Entrance className="flex flex-col items-start gap-1">
    {/* Both lines at their own height (link 20px, title 30px), as in the skeleton */}
    <EntranceItem className="flex">
      <Link
        href={ROUTES.race(race.year, slug)}
        className="group inline-flex items-center gap-2 rounded-sm text-sm text-muted transition-colors hover:text-text">
        <span
          aria-hidden="true"
          className="transition-transform duration-150 ease-snap group-hover:-translate-x-0.5">
          ←
        </span>
        {race.name}
      </Link>
    </EntranceItem>
    <EntranceItem className="sr-only sm:not-sr-only">
      <h1 className="font-display text-3xl leading-none font-bold text-balance uppercase italic">
        <span className="sr-only">{race.name} </span>
        Replay{' '}
        <span className="text-base leading-none font-semibold tracking-[0.06em] text-muted not-italic">
          · Round {race.round} · {formatLocalDate(race.localDate, { year: true })}
        </span>
      </h1>
    </EntranceItem>
  </Entrance>
);
