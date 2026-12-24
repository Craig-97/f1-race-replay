'use client';

import { useShallow } from 'zustand/react/shallow';
import { FEED_BUTTON_ID, FEED_PANEL_ID } from '~/constants';
import { cn } from '~/lib/cn';
import { useReplayStore } from '~/state/replay';

/* Opens and closes the race feed, over the map's bottom-right corner. Icon only on phones */
export const FeedButton = () => {
  const { open, toggleFeed, name } = useReplayStore(
    useShallow(s => ({ open: s.feedOpen, toggleFeed: s.toggleFeed, name: s.session.feedName }))
  );

  return (
    <button
      id={FEED_BUTTON_ID}
      type="button"
      aria-expanded={open}
      aria-controls={open ? FEED_PANEL_ID : undefined}
      onClick={event => {
        // A click with no pointer behind it (detail 0) came from Enter or Space
        const keyboard = event.detail === 0;
        toggleFeed({ keyboard });
        // Let go after a pointer's click, so Space plays and pauses
        if (!keyboard) event.currentTarget.blur();
      }}
      className={cn(
        'pointer-events-auto inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border font-display text-xs font-semibold tracking-[0.06em] uppercase backdrop-blur-md transition-colors duration-150 ease-snap focus-visible:focus-ring-inset sm:px-3.5',
        open
          ? 'border-transparent bg-text text-bg'
          : 'border-line-strong bg-bg/80 text-muted hover:text-text'
      )}>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className="size-5">
        <path d="M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h7" />
      </svg>
      <span className="max-sm:sr-only">{name}</span>
    </button>
  );
};
