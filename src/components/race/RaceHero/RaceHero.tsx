import Link from 'next/link';
import { PrefetchReplayLink } from '~/components/replay';
import { buttonVariants, CircuitOutline, Entrance, EntranceItem, PlayIcon } from '~/components/ui';
import { circuitTransitionName, ROUTES } from '~/constants';
import { formatLocalDate, Race } from '~/lib/season';
import { CircuitOutline as CircuitShape } from '~/lib/track';

interface RaceHeroProps {
  race: Race;
  // Undefined for a circuit not in circuits.json yet
  outline?: CircuitShape;
}

/*
 * The race page header: back to the season, round and date, the Grand Prix and its circuit
 * drawn large, and the way into the replay (or when it will be ready)
 */
export const RaceHero = ({ race, outline }: RaceHeroProps) => {
  // Only finished races can be replayed
  const replaySlug = race.status === 'finished' ? race.slug : null;

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={ROUTES.season(race.year)}
        className="group inline-flex w-fit items-center gap-2 rounded-sm text-sm text-muted transition-colors hover:text-text">
        <span
          aria-hidden="true"
          className="transition-transform duration-150 ease-snap group-hover:-translate-x-0.5">
          ←
        </span>
        All {race.year} races
      </Link>
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-10">
        <Entrance className="flex flex-col items-start gap-4">
          <EntranceItem>
            <p className="eyebrow">
              Round {race.round} · {formatLocalDate(race.localDate, { year: true })}
            </p>
          </EntranceItem>
          <EntranceItem>
            <h1 className="font-display text-5xl leading-[0.95] font-bold text-balance uppercase italic sm:text-7xl">
              {race.name}
            </h1>
            <p className="mt-3 text-lg text-pretty text-muted">
              {race.circuit}, {race.country}
            </p>
          </EntranceItem>
          <EntranceItem className="pt-2">
            {replaySlug ? (
              <PrefetchReplayLink
                sessionKey={race.sessionKey}
                href={ROUTES.replay(race.year, replaySlug)}
                className={buttonVariants({ variant: 'primary', size: 'lg' })}>
                <PlayIcon />
                Watch replay
              </PrefetchReplayLink>
            ) : (
              <p className="rounded-lg border border-line bg-panel px-4 py-3 text-pretty text-muted">
                Replay available a few hours after the race.
              </p>
            )}
          </EntranceItem>
        </Entrance>
        <div className="h-52 sm:h-72 md:h-80">
          {outline ? (
            <CircuitOutline
              outline={outline}
              teamColour={race.winner?.teamColour}
              tint={race.winner ? 'always' : 'none'}
              className="size-full overflow-visible"
              transitionName={circuitTransitionName(race.sessionKey)}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
};
