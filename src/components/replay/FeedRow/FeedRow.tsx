'use client';

import { m } from 'motion/react';
import { DriverPhoto } from '~/components/ui';
import { DRIVER_PANEL_FADE } from '~/constants';
import { cn } from '~/lib/cn';
import { FeedEvent, ReplayDriver } from '~/lib/replay';
import { FeedMark } from '../FeedMark';
import { RadioButton } from '../RadioButton';

interface FeedRowProps {
  event: FeedEvent;
  /* Who is on the radio; undefined for anything else */
  driver: ReplayDriver | undefined;
  /* It just happened: it fades in and rises into place */
  arriving: boolean;
}

/* One event of the race feed: its lap, what happened, and Play for team radio */
export const FeedRow = ({ event, driver, arriving }: FeedRowProps) => (
  <m.li
    initial={arriving ? { opacity: 0, y: 8 } : false}
    animate={{ opacity: 1, y: 0 }}
    transition={DRIVER_PANEL_FADE}
    className="flex min-h-11 items-center gap-3 border-b border-line py-1.5 text-sm last:border-b-0">
    <span className={cn('shrink-0 text-xs text-faint', event.at ? 'w-16 tabular-nums' : 'w-12')}>
      {event.at ?? (event.lap === 0 ? 'Grid' : `Lap ${event.lap}`)}
    </span>
    <FeedMark tone={event.tone} />
    {driver ? (
      <>
        <DriverPhoto
          driver={{ code: driver.code, photo: driver.photo, teamColour: driver.colour }}
          sizes="36px"
          className="size-9 shrink-0"
        />
        <span className="min-w-0 flex-1">{driver.surname} on the radio</span>
        <RadioButton event={event} />
      </>
    ) : (
      <span className="min-w-0 flex-1 text-pretty">{event.text}</span>
    )}
  </m.li>
);
