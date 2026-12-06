import { PrefetchReplayLink } from '~/components/replay';
import { buttonVariants, CircuitOutline, Entrance, EntranceItem, PlayIcon } from '~/components/ui';
import { ROUTES } from '~/constants';
import { Race } from '~/lib/season';
import { CircuitOutline as CircuitShape } from '~/lib/track';
import { RaceMeta } from '../RaceMeta';
import { TeamGlow } from '../TeamGlow';
import { WinnerTag } from '../WinnerTag';

interface LatestRaceHeroProps {
  // A finished race: it has a slug and a winner
  race: Race;
  outline?: CircuitShape;
}

/* The most recent finished race, large, with the way into its replay */
export const LatestRaceHero = ({ race, outline }: LatestRaceHeroProps) => {
  const { winner, slug } = race;

  return (
    <section
      aria-labelledby="latest-race"
      className="relative overflow-hidden rounded-2xl border border-line bg-panel">
      <TeamGlow colour={winner?.teamColour} />
      <div className="relative grid items-center gap-6 p-6 sm:p-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-10">
        {/*
         * Phones: small in the top corner beside the eyebrow, above the name, so it never sits
         * under text and the replay link stays on the first screen
         */}
        <div className="pointer-events-none absolute top-3 right-3 size-14 sm:top-5 sm:right-5 md:relative md:inset-auto md:order-2 md:size-auto md:h-80">
          {outline ? (
            <CircuitOutline
              outline={outline}
              teamColour={winner?.teamColour}
              tint="always"
              className="size-full overflow-visible"
            />
          ) : null}
        </div>
        <Entrance className="relative flex flex-col items-start gap-5 md:order-1">
          <EntranceItem>
            <p className="eyebrow">Latest race</p>
          </EntranceItem>
          <EntranceItem>
            <h2
              id="latest-race"
              className="font-display text-4xl leading-[0.95] font-bold text-balance uppercase italic sm:text-6xl">
              {race.name}
            </h2>
            <RaceMeta race={race} className="mt-3" />
          </EntranceItem>
          {winner ? (
            <EntranceItem>
              <WinnerTag winner={winner} size="lg" />
            </EntranceItem>
          ) : null}
          {slug ? (
            <EntranceItem className="pt-1">
              <PrefetchReplayLink
                sessionKey={race.sessionKey}
                href={ROUTES.replay(race.year, slug)}
                className={buttonVariants({ variant: 'primary', size: 'lg' })}>
                <PlayIcon />
                Watch replay
              </PrefetchReplayLink>
            </EntranceItem>
          ) : null}
        </Entrance>
      </div>
    </section>
  );
};
