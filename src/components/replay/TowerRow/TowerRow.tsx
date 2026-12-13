'use client';

import { useShallow } from 'zustand/react/shallow';
import { motion, useReducedMotion } from 'motion/react';
import { TyreBadge } from '~/components/ui';
import { TOWER_REORDER_SPRING } from '~/constants';
import { usePositionFlash } from '~/hooks';
import { cn } from '~/lib/cn';
import { ReplayDriver, TowerRow as Row } from '~/lib/replay';
import { GapMode, useReplayStore } from '~/state/replay';
import { DRIVER_PANEL_ID, towerRowId } from '../DriverPanel/constants';
import { TeamDot } from '../TeamDot';
import { TowerName } from '../TowerName';
import { TowerPosition } from '../TowerPosition';
import { gapLabel } from './gapLabel';

interface TowerRowProps {
  row: Row;
  driver: ReplayDriver;
  mode: GapMode;
  lap: number;
  /* Under the pointer or focused, or pinned: the car is emphasised on the map */
  highlighted: boolean;
  /* Pinned: the car is emphasised and its driver panel is open */
  pinned: boolean;
  /* False for a long seek: the row jumps to its place */
  animate: boolean;
}

/* Sized to its text at the end of the fixed-width timing column, not stretched across it */
const TAG =
  'justify-self-end rounded-sm px-1.5 py-1 font-display text-xs font-bold tracking-[0.08em]';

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
  if (!tag) return cn('num', leads ? 'text-text' : 'text-muted');
  // OUT and DSQ take the row's text colour
  return cn(TAG, status === 'pit' ? 'bg-text text-bg' : 'border border-line-strong');
};

/*
 * One car in the timing tower. A button: hovering or keyboard-focusing it emphasises the car on the
 * map, clicking pins that and opens the driver's panel (click again, or Escape, to close it).
 * Opened from the keyboard, the panel takes focus. Slides to its new place when the
 * order changes, with a green or red flash on the position for a place gained or lost.
 */
export const TowerRow = ({
  row,
  driver,
  mode,
  lap,
  highlighted,
  pinned,
  animate
}: TowerRowProps) => {
  const reduceMotion = useReducedMotion();
  const { highlight, togglePin } = useReplayStore(
    useShallow(s => ({ highlight: s.highlight, togglePin: s.togglePin }))
  );
  const gone = row.status === 'out' || row.status === 'dsq';
  const flash = usePositionFlash(row.position, { enabled: animate && !reduceMotion && !gone });
  const timing = gapLabel(row, { mode, lap });

  return (
    <motion.li
      layout={animate && !reduceMotion ? 'position' : false}
      transition={TOWER_REORDER_SPRING}
      // Opaque (the bar), and the car gaining a place on top, so rows swapping don't print over each other
      className={cn(
        // Desktop: rows share the tower's free height, between 28px and 36px each
        'relative rounded-md bg-bar lg:flex lg:max-h-9 lg:min-h-7 lg:flex-1',
        flash?.kind === 'gain' && 'z-1'
      )}>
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
        onBlur={() => highlight(null)}
        // A click with no pointer behind it (detail 0) came from Enter or Space
        onClick={event => togglePin(driver.number, { keyboard: event.detail === 0 })}
        className={cn(
          // On phones, focus scrolls a row clear of the controls stuck to the top
          'grid h-9 w-full cursor-pointer grid-cols-[2rem_0.625rem_minmax(0,1fr)_4.75rem_1.5rem] items-center gap-2.5 rounded-md pr-2 pl-0 text-left transition-colors duration-150 ease-snap focus-visible:focus-ring-inset max-lg:scroll-mt-40 lg:h-auto',
          highlighted ? 'bg-white/8' : 'hover:bg-white/6',
          pinned && 'bg-white/12',
          // Faint text is readable on the plain row only, not on a hovered, lit or pinned one
          gone && (highlighted || pinned ? 'text-muted' : 'text-faint hover:text-muted')
        )}>
        <TowerPosition position={row.position} flash={flash} />
        <TeamDot driver={driver} />
        <TowerName driver={driver} />
        <span
          className={cn(
            'text-right text-sm leading-none',
            timingClass({ tag: timing.tag, status: row.status, leads: row.position === 1 })
          )}>
          {timing.spoken ? (
            <>
              <span aria-hidden="true">{timing.text}</span>
              <span className="sr-only">{timing.spoken}</span>
            </>
          ) : (
            timing.text
          )}
        </span>
        <TyreBadge compound={row.compound} />
      </button>
      {pinned ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1 left-0 w-0.5 rounded-full"
          style={{ backgroundColor: driver.colour }}
        />
      ) : null}
    </motion.li>
  );
};
