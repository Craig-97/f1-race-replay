'use client';

import { useId } from 'react';
import { useRadioAutoPlay } from '~/hooks';
import { cn } from '~/lib/cn';

/* The feed's "Auto-play radio" switch, saved and shared by every replay */
export const RadioAutoPlaySwitch = () => {
  const { autoPlay, toggleAutoPlay } = useRadioAutoPlay();
  const noteId = useId();

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={autoPlay}
        aria-describedby={noteId}
        onClick={toggleAutoPlay}
        // 28px tall with a 44px tap area around it (the pseudo-element)
        className="relative inline-flex h-7 cursor-pointer items-center gap-2 rounded-sm text-sm text-muted transition-colors before:absolute before:-inset-x-1 before:-inset-y-2 hover:text-text">
        <span
          aria-hidden="true"
          className={cn(
            'flex h-5 w-9 items-center rounded-full border p-0.5 transition-colors duration-150 ease-snap',
            autoPlay ? 'border-text bg-text' : 'border-line-strong bg-panel'
          )}>
          <span
            className={cn(
              'size-3.5 rounded-full transition-[translate,background-color] duration-150 ease-snap motion-reduce:transition-none',
              autoPlay ? 'translate-x-4 bg-bg' : 'bg-muted'
            )}
          />
        </span>
        Auto-play radio
      </button>
      <span id={noteId} className="sr-only">
        At 1&times; and 2&times;, with sound on.
      </span>
    </>
  );
};
