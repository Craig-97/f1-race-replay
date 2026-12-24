'use client';

import Link from 'next/link';
import { m } from 'motion/react';
import { CircuitOutline } from '~/components/ui';
import { circuitTransitionName, RACE_CARD_TRANSITION, ROUTES } from '~/constants';
import { landAtTop, useIntentPrefetch, useScrollReveal } from '~/hooks';
import { cn } from '~/lib/cn';
import { formatLocalDate, Race } from '~/lib/season';
import { CircuitOutline as CircuitShape } from '~/lib/track';
import { RaceStatusBadge, statusLabel } from '../RaceStatusBadge';
import { WinnerTag } from '../WinnerTag';
import {
  CARD_HOVER,
  CARD_SURFACE,
  CARD_TEXT,
  MAX_COLUMNS,
  ROW_STAGGER,
  TITLE_TAGS
} from './constants';

const MotionLink = m.create(Link);

interface RaceCardProps {
  // Without its sessions, which every card would send to the browser for nothing
  race: Omit<Race, 'sessions'>;
  // The race has no result yet, but its weekend has a session to show
  underWay?: boolean;
  // Undefined for a circuit not in circuits.json yet: the card shows no outline
  outline?: CircuitShape;
  // Place in the calendar, for the stagger along a row
  index: number;
  // The title's heading level: one below the season's
  titleLevel?: 2 | 3;
}

/*
 * One round of the season. Finished races, and weekends under way, link to their race page; the
 * others say why not. Enters as it scrolls into view and draws its circuit; on hover or keyboard
 * focus it lifts, tints the circuit in the winner's team colour and sends a dot round it once.
 * Following it morphs the circuit into the race page's.
 */
export const RaceCard = ({
  race,
  underWay = false,
  outline,
  index,
  titleLevel = 2
}: RaceCardProps) => {
  const Title = TITLE_TAGS[titleLevel];
  const { ref, opacity, y, draw } = useScrollReveal<HTMLLIElement>({
    delay: (index % MAX_COLUMNS) * ROW_STAGGER
  });
  const { winner } = race;
  const href =
    (race.status === 'finished' || underWay) && race.slug
      ? ROUTES.race(race.year, race.slug)
      : null;
  // For the link's name: the badge as words in a sentence
  const outcome =
    race.status === 'finished'
      ? `winner ${winner?.code}`
      : statusLabel({ status: race.status, underWay }).toLowerCase();
  const intentPrefetch = useIntentPrefetch(href);

  const body = (
    <>
      {winner ? (
        // The winner's team colour glows up from the bottom on hover / focus
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 ease-snap group-hover:opacity-100 group-focus-visible:opacity-100"
          style={{
            background: `radial-gradient(120% 70% at 50% 110%, color-mix(in srgb, ${winner.teamColour} 22%, transparent), transparent 70%)`
          }}
        />
      ) : null}
      <p className="relative flex items-baseline justify-between gap-3">
        {race.round === null ? null : <span className="eyebrow">Round {race.round}</span>}
        <span className={cn('num text-muted', CARD_TEXT.meta)}>
          {formatLocalDate(race.localDate)}
        </span>
      </p>
      <Title className={cn('relative mt-3 text-balance', CARD_TEXT.title)}>{race.name}</Title>
      <p className={cn('relative mt-1 text-pretty text-muted', CARD_TEXT.meta)}>
        {race.circuit}, {race.country}
      </p>
      <div className="relative my-5 h-32">
        {outline ? (
          <CircuitOutline
            outline={outline}
            progress={draw}
            teamColour={winner?.teamColour}
            tint={href ? 'hover' : 'none'}
            className="size-full overflow-visible"
            transitionName={href ? circuitTransitionName(race.sessionKey) : undefined}
          />
        ) : null}
      </div>
      <div className="relative mt-auto flex min-h-7 items-center">
        {winner ? <WinnerTag winner={winner} /> : null}
        {race.status === 'finished' ? null : (
          <RaceStatusBadge status={race.status} underWay={underWay} />
        )}
      </div>
    </>
  );

  return (
    <m.li ref={ref} style={{ opacity, y }}>
      {href ? (
        <MotionLink
          href={href}
          // The circuit morphs into the race page's, whose header has to be loaded by the click
          transitionTypes={[RACE_CARD_TRANSITION]}
          // The race page starts at the top, its circuit on screen: see `useTopLanding`
          scroll={false}
          onNavigate={() => landAtTop(href)}
          {...intentPrefetch}
          aria-label={`${race.name}, Round ${race.round}, ${outcome}`}
          initial="rest"
          animate="rest"
          whileHover="active"
          whileFocus="active"
          variants={CARD_HOVER.variants}
          transition={CARD_HOVER.transition}
          className={cn(
            CARD_SURFACE,
            'group transition-colors duration-200 ease-snap hover:border-line-strong focus-visible:border-line-strong'
          )}>
          {body}
        </MotionLink>
      ) : (
        <div className={cn(CARD_SURFACE, race.status === 'cancelled' && 'opacity-55')}>{body}</div>
      )}
    </m.li>
  );
};
