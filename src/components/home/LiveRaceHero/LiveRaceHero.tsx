import { RaceMeta, TeamGlow, WinnerTag } from '~/components/calendar';
import { PrefetchReplayLink } from '~/components/links';
// Not from the barrel, which registers the whole player
import { IntroLights } from '~/components/replay/IntroLights';
import { ReplayPreview } from '~/components/replay/ReplayPreview';
import { buttonVariants, Entrance, EntranceItem, PlayIcon } from '~/components/ui';
import { ROUTES } from '~/constants';
import { ReplayTimeline } from '~/lib/replay';
import { Race } from '~/lib/season';
import { IntroScope } from '../IntroScope';
import { SkipIntroButton } from '../SkipIntroButton';
import {
  DETAILS_CLASS,
  GRID_CLASS,
  HEADLINE,
  HEADLINE_CLASS,
  LINK_CLASS,
  SECTION_CLASS,
  SKIP_CLASS,
  STAGE_CLASS,
  STREAK_CLASS,
  TEXT_CLASS,
  WRAPPER_CLASS
} from './constants';

interface LiveRaceHeroProps {
  /* The latest finished race: it has a slug and a winner */
  race: Race;
  /* Its opening lap, from `getOpeningLap` */
  excerpt: ReplayTimeline;
}

/*
 * The top of the landing page: the headline and the way into the latest race's replay, beside a
 * looping preview of its opening lap
 */
export const LiveRaceHero = ({ race, excerpt }: LiveRaceHeroProps) => {
  const { winner, slug, name, year } = race;

  return (
    <IntroScope className={WRAPPER_CLASS}>
      <section aria-labelledby="live-hero" className={SECTION_CLASS}>
        <TeamGlow colour={winner?.teamColour} />
        <div className={GRID_CLASS}>
          {/* First, so it is the first tab stop while the intro plays */}
          <SkipIntroButton className={SKIP_CLASS} />
          <Entrance className={TEXT_CLASS}>
            <EntranceItem>
              <p className="eyebrow">Latest race · {name}</p>
            </EntranceItem>
            <EntranceItem className="intro-headline">
              <h1 id="live-hero" className={HEADLINE_CLASS}>
                {HEADLINE}
              </h1>
              <span
                aria-hidden="true"
                className={STREAK_CLASS}
                style={{ backgroundColor: winner?.teamColour ?? 'var(--color-text)' }}
              />
            </EntranceItem>
            <EntranceItem>
              <p className="text-lg text-pretty text-muted">
                Every car on track and the running order, lap by lap. Here&rsquo;s the start of the{' '}
                {name}.
              </p>
            </EntranceItem>
          </Entrance>
          {slug ? (
            <div className={LINK_CLASS}>
              <PrefetchReplayLink
                sessionKey={race.sessionKey}
                // Loading `/` downloads no timeline, only the excerpt it was sent
                deferRoute
                href={ROUTES.replay(year, slug)}
                className={buttonVariants({ variant: 'primary', size: 'lg' })}>
                <PlayIcon />
                Watch full replay
              </PrefetchReplayLink>
            </div>
          ) : null}
          <div className={STAGE_CLASS}>
            <ReplayPreview
              excerpt={excerpt}
              raceName={name}
              year={year}
              overlay={<IntroLights />}
            />
          </div>
          <div className={DETAILS_CLASS}>
            <RaceMeta race={race} />
            {winner ? <WinnerTag winner={winner} size="lg" /> : null}
          </div>
        </div>
      </section>
    </IntroScope>
  );
};
