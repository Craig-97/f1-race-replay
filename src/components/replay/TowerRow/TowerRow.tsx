'use client';

import { ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { m, useReducedMotion } from 'motion/react';
import { PlacesChange, TyreBadge } from '~/components/ui';
import { TOWER_REORDER_SPRING } from '~/constants';
import { FastestLapFlash, usePositionFlash } from '~/hooks';
import { cn } from '~/lib/cn';
import { ReplayDriver, TowerRow as Row } from '~/lib/replay';
import { formatLapTime } from '~/lib/season';
import { useReplayStore } from '~/state/replay';
import { DRIVER_PANEL_ID, towerRowId } from '../DriverPanel/constants';
import { FastestLapSweep } from '../FastestLapSweep';
import { TeamDot } from '../TeamDot';
import { TowerBadges } from '../TowerBadges';
import { TowerName } from '../TowerName';
import { TowerPosition } from '../TowerPosition';
import { statusTagClass, TimingLabel } from './gapLabel';

interface TowerRowProps {
  row: Row;
  driver: ReplayDriver;
  /* The figure or tag in its timing column */
  timing: TimingLabel;
  /* At the row's end, in place of the tyre */
  end?: ReactNode;
  /* Out of it: retired, disqualified or knocked out */
  gone: boolean;
  /* Under the pointer or focused, or pinned: the car is emphasised on the map */
  highlighted: boolean;
  /* Pinned: the car is emphasised and its driver panel is open */
  pinned: boolean;
  /* False for a long seek: the row jumps to its place */
  animate: boolean;
  /* The car has just set the fastest lap: the row lights up, its time in the timing column */
  newFastest?: FastestLapFlash;
}

/* The timing column: a PIT / OUT / DSQ tag, else the figure (the leader's in full white) */
const timingClass = ({
  tag,
  status,
  leads
}: {
  tag: boolean;
  status: Row['status'];
  leads: boolean;
}) => {
  if (!tag || status === 'running') return cn('num', leads ? 'text-text' : 'text-muted');
  // Sized to its text at the end of the fixed-width timing column, not stretched across it. OUT
  // and DSQ take the row's text colour
  return cn('justify-self-end', statusTagClass(status));
};

const Figure = ({ timing: { text, spoken, places } }: { timing: TimingLabel }) => {
  if (places !== undefined) return <PlacesChange places={places} />;
  if (!spoken) return text;
  return (
    <>
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{spoken}</span>
    </>
  );
};

/*
 * One car in the timing tower. A button: hovering or keyboard-focusing it emphasises the car on the
 * map, clicking pins that and opens the driver's panel (click again, or Escape, to close it).
 * Opened from the keyboard, the panel takes focus; clicked, the row lets go of focus so Space
 * still plays and pauses. Slides to its new place when the order changes, with a green or red
 * flash on the position for a place gained or lost.
 */
export const TowerRow = ({
  row,
  driver,
  timing,
  end,
  gone,
  highlighted,
  pinned,
  animate,
  newFastest
}: TowerRowProps) => {
  const reduceMotion = useReducedMotion();
  const { highlight, togglePin } = useReplayStore(
    useShallow(s => ({ highlight: s.highlight, togglePin: s.togglePin }))
  );
  const flash = usePositionFlash(row.position, { enabled: animate && !reduceMotion && !gone });
  // Never over a PIT tag
  const lapTime = newFastest && !timing.tag ? formatLapTime(newFastest.time) : null;

  return (
    <m.li
      layout={animate && !reduceMotion ? 'position' : false}
      transition={TOWER_REORDER_SPRING}
      // Opaque (the bar), and the car gaining a place on top, so rows swapping don't print over
      // each other
      className={cn(
        // Desktop: rows share the tower's free height, between 28px and 36px each
        'relative rounded-md bg-bar lg:flex lg:max-h-9 lg:min-h-7 lg:flex-1',
        flash?.kind === 'gain' && 'z-1'
      )}>
      {newFastest ? <FastestLapSweep key={newFastest.time} /> : null}
      <button
        type="button"
        id={towerRowId(driver.number)}
        aria-expanded={pinned}
        aria-controls={pinned ? DRIVER_PANEL_ID : undefined}
        onPointerEnter={() => highlight(driver.number)}
        onPointerLeave={() => highlight(null)}
        // Keyboard focus only: a click (which may have just unpinned) shouldn't leave it lit
        onFocus={event => {
          if (event.currentTarget.matches(':focus-visible')) highlight(driver.number);
        }}
        // The pointer still over the row keeps it lit (a click lets go of focus below)
        onBlur={event => {
          if (!event.currentTarget.matches(':hover')) highlight(null);
        }}
        // A click with no pointer behind it (detail 0) came from Enter or Space. A pointer click
        // lets go of focus, so Space plays and pauses rather than pressing the row again
        onClick={event => {
          const keyboard = event.detail === 0;
          togglePin(driver.number, { keyboard });
          if (!keyboard) event.currentTarget.blur();
        }}
        className={cn(
          // On phones, focus scrolls a row clear of the controls stuck to the top
          'relative grid h-9 w-full cursor-pointer grid-cols-[2rem_0.625rem_minmax(0,1fr)_4.75rem_1.5rem] items-center gap-2.5 rounded-md pr-2 pl-0 text-left transition-colors duration-150 ease-snap max-lg:scroll-mt-40 lg:h-auto',
          // The ring is drawn above the position box, which would cover the row's own outline
          'focus-visible:outline-none focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:z-1 focus-visible:after:rounded-md focus-visible:after:focus-ring-inset',
          highlighted ? 'bg-white/8' : 'hover:bg-white/6',
          pinned && 'bg-white/12',
          // Faint text is readable on the plain row only, not on a hovered, lit or pinned one
          gone && (highlighted || pinned ? 'text-muted' : 'text-faint hover:text-muted')
        )}>
        <TowerPosition position={row.position} flash={flash} />
        <TeamDot driver={driver} />
        {/* The name takes what the badges leave */}
        <span className="flex min-w-0 items-center gap-1.5">
          <TowerName driver={driver} />
          <TowerBadges row={row} />
        </span>
        <span
          className={cn(
            'text-right text-sm leading-none',
            timingClass({
              tag: timing.tag,
              status: row.status,
              leads: row.position === 1 || lapTime !== null
            })
          )}>
          {lapTime ?? <Figure timing={timing} />}
        </span>
        {end ?? <TyreBadge compound={row.compound} />}
      </button>
      {pinned ? (
        <span
          aria-hidden="true"
          // Above the focus ring
          className="pointer-events-none absolute inset-y-1 left-0 z-2 w-0.5 rounded-full"
          style={{ backgroundColor: driver.colour }}
        />
      ) : null}
    </m.li>
  );
};
