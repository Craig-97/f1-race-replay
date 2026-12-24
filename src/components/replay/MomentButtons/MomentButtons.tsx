'use client';

import { MouseEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { cn } from '~/lib/cn';
import { momentFrom } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';

const BUTTON_CLASS =
  'inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md font-display text-xs font-semibold tracking-wide uppercase text-muted transition-colors duration-150 ease-snap hover:text-text focus-visible:focus-ring-inset aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:text-muted';

/*
 * Previous and next key moment: a pass into the top three, a retirement, a top-three stop, a
 * Safety Car, VSC or red flag. The moment jumped to is announced; `EventCard` shows it. Nothing in
 * a race without any. At either end a button is only `aria-disabled`, so it keeps focus.
 */
export const MomentButtons = () => {
  const { any, hasPrevious, hasNext, comingUp, seekMoment } = useReplayStore(
    useShallow(s => ({
      any: s.moments.length > 0,
      // Every clock move outside playback, and every second of playback, comes with a store change
      hasPrevious: Boolean(momentFrom(s.moments, { time: s.clock.get(), direction: -1 })),
      hasNext: Boolean(momentFrom(s.moments, { time: s.clock.get(), direction: 1 })),
      comingUp: s.comingUp,
      seekMoment: s.seekMoment
    }))
  );
  if (!any) return null;

  const jump = (direction: 1 | -1) => (event: MouseEvent<HTMLButtonElement>) => {
    seekMoment(direction);
    // Let go after a pointer's click (Enter and Space have no detail), so Space plays and pauses
    if (event.detail > 0) event.currentTarget.blur();
  };

  return (
    <div className="flex shrink-0 items-center">
      <button
        type="button"
        aria-label="Previous moment"
        title="Previous moment (P)"
        aria-disabled={!hasPrevious}
        onClick={jump(-1)}
        className={cn(BUTTON_CLASS, 'w-11')}>
        <MomentIcon className="-scale-x-100" />
      </button>
      <button
        type="button"
        aria-label="Next moment"
        title="Next moment (N)"
        aria-disabled={!hasNext}
        onClick={jump(1)}
        className={cn(BUTTON_CLASS, 'min-w-11 px-2 @3xl:px-0')}>
        <span aria-hidden="true" className="@3xl:hidden">
          Next moment
        </span>
        <MomentIcon />
      </button>
      <span role="status" className="sr-only">
        {comingUp?.text}
      </span>
    </div>
  );
};

/* A chevron up against a bar. Decorative. */
const MomentIcon = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('size-5', className)}>
    <path d="m7 5 7 7-7 7M18 5v14" />
  </svg>
);
