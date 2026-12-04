'use client';

import { useShallow } from 'zustand/react/shallow';
import { motion, useReducedMotion } from 'motion/react';
import { TyreBadge } from '~/components/ui';
import { TOWER_REORDER_SPRING } from '~/constants';
import { useFitsWidth, usePositionFlash } from '~/hooks';
import { cn } from '~/lib/cn';
import { ReplayDriver, TowerRow as Row } from '~/lib/replay';
import { GapMode, useReplayStore } from '~/state/replay';
import { gapLabel } from './gapLabel';

interface TowerRowProps {
  row: Row;
  driver: ReplayDriver;
  mode: GapMode;
  lap: number;
  /* Under the pointer or focused, or pinned: the car is emphasised on the map */
  highlighted: boolean;
  pinned: boolean;
  /* False for a long seek: the row jumps to its place */
  animate: boolean;
}

const FLASH_COLOURS = { gain: 'bg-gain', loss: 'bg-loss' };

/* The name column: clipped sideways only (an accent above the line must not be cut) */
const NAME_CLASS = 'relative flex min-w-0 items-baseline overflow-x-clip';
const NAME_TEXT_CLASS =
  'font-display text-base leading-none font-semibold tracking-[0.04em] whitespace-nowrap uppercase';
/* An invisible copy of the surname, only to measure how wide it is (the text is generated) */
const NAME_MEASURE_CLASS = 'invisible absolute top-0 left-0 after:content-[attr(data-text)]';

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
 * map, clicking pins that (click again, or Escape, to unpin). Slides to its new place when the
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
  const ring = driver.marker === 'ring';
  const { containerRef, contentRef, fits } = useFitsWidth(driver.surname);

  return (
    <motion.li
      layout={animate && !reduceMotion ? 'position' : false}
      transition={TOWER_REORDER_SPRING}
      // Opaque, and the car gaining a place on top, so rows swapping don't print over each other
      className={cn(
        // Desktop: rows share the tower's free height, between 28px and 36px each
        'relative rounded-md bg-row lg:flex lg:max-h-9 lg:min-h-7 lg:flex-1',
        flash?.kind === 'gain' && 'z-1'
      )}>
      <button
        type="button"
        aria-pressed={pinned}
        onPointerEnter={() => highlight(driver.number)}
        onPointerLeave={() => highlight(null)}
        // Keyboard focus only: a click (which may have just unpinned) shouldn't leave it lit
        onFocus={event => {
          if (event.currentTarget.matches(':focus-visible')) highlight(driver.number);
        }}
        onBlur={() => highlight(null)}
        onClick={() => togglePin(driver.number)}
        className={cn(
          // On phones, focus scrolls a row clear of the controls stuck to the top
          'grid h-9 w-full cursor-pointer grid-cols-[1.75rem_0.625rem_minmax(0,1fr)_4.75rem_1.5rem] items-center gap-2.5 rounded-md px-2 text-left transition-colors duration-150 ease-snap focus-visible:focus-ring-inset max-lg:scroll-mt-40 lg:h-auto',
          highlighted ? 'bg-panel-hover' : 'hover:bg-panel',
          pinned && 'bg-white/10',
          // Faint text is readable on the plain row only, not on a lit or pinned one
          gone && (highlighted || pinned ? 'text-muted' : 'text-faint')
        )}>
        <span className="relative text-right font-display text-base leading-none font-bold italic">
          {flash ? (
            <motion.span
              key={flash.id}
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.6, 0] }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              className={cn(
                'absolute -inset-x-1 -inset-y-1.5 rounded-sm',
                FLASH_COLOURS[flash.kind]
              )}
            />
          ) : null}
          <span className="relative">{row.position}</span>
        </span>
        <span
          aria-hidden="true"
          className={cn('size-2.5 rounded-full', ring && 'border-2 bg-bg')}
          style={ring ? { borderColor: driver.colour } : { backgroundColor: driver.colour }}
        />
        {/* The surname, or the code when it would not fit (never cut off with an ellipsis) */}
        <span ref={containerRef} className={NAME_CLASS}>
          <span aria-hidden="true" className={NAME_TEXT_CLASS}>
            {fits ? driver.surname : driver.code}
          </span>
          <span
            ref={contentRef}
            aria-hidden="true"
            data-text={driver.surname}
            className={cn(NAME_TEXT_CLASS, NAME_MEASURE_CLASS)}
          />
          <span className="sr-only">{driver.name}</span>
        </span>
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
