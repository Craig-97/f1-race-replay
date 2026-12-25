'use client';

import { useId } from 'react';
import { cn } from '~/lib/cn';

interface FeedSwitchProps {
  label: string;
  /* Read out after the label */
  note: string;
  on: boolean;
  onToggle: () => void;
}

/* A setting in the race feed's header */
export const FeedSwitch = ({ label, note, on, onToggle }: FeedSwitchProps) => {
  const noteId = useId();

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-describedby={noteId}
        onClick={onToggle}
        // 28px tall with a 44px tap area around it (the pseudo-element)
        className="relative inline-flex h-7 cursor-pointer items-center gap-2 rounded-sm text-sm text-muted transition-colors before:absolute before:-inset-x-1 before:-inset-y-2 hover:text-text">
        <span
          aria-hidden="true"
          className={cn(
            'flex h-5 w-9 items-center rounded-full border p-0.5 transition-colors duration-150 ease-snap',
            on ? 'border-text bg-text' : 'border-line-strong bg-panel'
          )}>
          <span
            className={cn(
              'size-3.5 rounded-full transition-[translate,background-color] duration-150 ease-snap motion-reduce:transition-none',
              on ? 'translate-x-4 bg-bg' : 'bg-muted'
            )}
          />
        </span>
        {label}
      </button>
      <span id={noteId} className="sr-only">
        {note}
      </span>
    </>
  );
};
