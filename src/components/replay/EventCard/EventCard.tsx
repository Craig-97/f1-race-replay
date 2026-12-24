'use client';

import { ReactNode } from 'react';
import { AnimatePresence, m, useIsPresent } from 'motion/react';
import { DriverPhoto } from '~/components/ui';
import { EVENT_CARD_FADE, EVENT_CARD_SPRING } from '~/constants';
import { useEventCard, useFocusHandoff } from '~/hooks';
import { FeedEvent } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';
import { FeedMark } from '../FeedMark';
import { RadioButton } from '../RadioButton';
import { KIND_LABELS } from './constants';

/*
 * What just happened, over the map's bottom-left corner as the replay plays through it, or what is
 * coming up after a jump to a key moment. It isn't announced: cards come every few seconds, and
 * the race feed has them all.
 */
export const EventCard = () => {
  const { card, comingUp } = useEventCard();

  return (
    <div className="empty:hidden">
      <AnimatePresence mode="popLayout">
        {card ? <Card key={card.id} label={KIND_LABELS[card.kind]} event={card} /> : null}
        {!card && comingUp ? (
          <Card key="coming-up" label="Coming up">
            {comingUp.text}
          </Card>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

type CardProps = { label: string } & (
  { event: FeedEvent; children?: never } | { event?: never; children: ReactNode }
);

const Card = ({ label, event, children }: CardProps) => {
  const driver = useReplayStore(s =>
    s.timeline.drivers.find(({ number }) => number === event?.driver)
  );

  const playButtonRef = useReplayStore(s => s.playButtonRef);
  // Its Play button may hold focus as the card leaves, or as another takes its place
  const present = useIsPresent();
  const ref = useFocusHandoff<HTMLDivElement>({ leaving: !present, to: playButtonRef });

  return (
    <m.div
      ref={ref}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: EVENT_CARD_FADE }}
      transition={{ y: EVENT_CARD_SPRING, opacity: EVENT_CARD_FADE }}
      className="flex max-w-80 items-center gap-3 rounded-lg border border-line-strong bg-bg/90 py-2 pr-3 pl-2 backdrop-blur-md">
      <FeedMark tone={event?.tone ?? 'neutral'} />
      {driver ? (
        <DriverPhoto
          driver={{ code: driver.code, photo: driver.photo, teamColour: driver.colour }}
          sizes="44px"
          className="size-11 shrink-0"
        />
      ) : null}
      <div className="min-w-0">
        <p className="eyebrow text-faint">{label}</p>
        <p className="text-sm font-semibold text-pretty">
          {driver?.surname ?? event?.text ?? children}
        </p>
      </div>
      {event?.url ? <RadioButton event={event} /> : null}
    </m.div>
  );
};
