import Link from 'next/link';
import { Entrance, EntranceItem } from '~/components/ui';
import { ROUTES } from '~/constants';
import { formatLocalDate, Race } from '~/lib/season';

interface ReplayHeaderProps {
  race: Race;
  slug: string;
}

/*
 * The replay's page header, on one line from `sm`: back to the race page, the title, then the
 * round and date, on a shared baseline. On phones the back link names the race and the title is
 * for screen readers only, to keep the bar compact. It wraps rather than truncating if it ever
 * runs out of room.
 */
export const ReplayHeader = ({ race, slug }: ReplayHeaderProps) => (
  <Entrance className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
    <EntranceItem>
      <Link
        href={ROUTES.race(race.year, slug)}
        className="group inline-flex items-center gap-2 rounded-sm text-sm leading-5 text-muted transition-colors hover:text-text">
        <span
          aria-hidden="true"
          className="transition-transform duration-150 ease-snap group-hover:-translate-x-0.5">
          ←
        </span>
        {race.name}
      </Link>
    </EntranceItem>
    <EntranceItem className="sr-only sm:not-sr-only">
      <h1 className="font-display text-xl leading-7 font-bold uppercase italic">
        <span className="sr-only">{race.name} </span>
        Replay
      </h1>
    </EntranceItem>
    <EntranceItem className="sr-only sm:not-sr-only">
      <p className="text-sm leading-5 text-muted">
        Round {race.round} · {formatLocalDate(race.localDate, { year: true })}
      </p>
    </EntranceItem>
  </Entrance>
);
