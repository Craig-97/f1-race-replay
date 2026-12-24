import { BackLink, Entrance, EntranceItem } from '~/components/ui';
import { formatLocalDate, Race } from '~/lib/season';

interface ReplayHeaderProps {
  // A Grand Prix, or a sprint as a race of its own (`sprintRace`)
  race: Race;
  // The race page, or its Sprint tab
  backHref: string;
}

/*
 * The replay's page header, on one line from `sm`: back to the race page, the title, then the
 * round and date, on a shared baseline. On phones the back link names the race and the title is
 * for screen readers only, to keep the bar compact. It wraps rather than truncating if it ever
 * runs out of room.
 */
export const ReplayHeader = ({ race, backHref }: ReplayHeaderProps) => (
  <Entrance className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
    <EntranceItem>
      <BackLink href={backHref}>{race.name}</BackLink>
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
