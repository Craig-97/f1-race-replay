import { useEffect } from 'react';
import { FEED_BUTTON_ID, FEED_PANEL_ID } from '~/constants';
import { toggleSoundMuted } from '~/lib/preferences';
import { ReplayState, SEEK_STEP, useReplayStoreApi } from '~/state/replay';

/* Where typing happens: no shortcut fires there */
const TEXT_ENTRY =
  'input:not([type=radio],[type=checkbox],[type=range],[type=button],[type=submit],[type=reset]), textarea, select, [contenteditable]:not([contenteditable=false])';

/* Controls that Space already presses or ticks (the scrubber doesn't use it) */
const SPACE_TAKEN = `${TEXT_ENTRY}, button, summary, [role=button], input:not([type=range])`;

/* Controls that arrow keys already move (radio groups, sliders) */
const ARROWS_TAKEN = `${TEXT_ENTRY}, input`;

/* A focused area that ↑ / ↓ scroll (the lap table, the feed's events) */
const SCROLLER = '[tabindex="0"]';

type Shortcut = (state: ReplayState) => void;

/* Closing the feed from inside it gives focus back to its button, or it would drop to the page */
const toggleFeed: Shortcut = state => {
  const inside = document.getElementById(FEED_PANEL_ID)?.contains(document.activeElement);
  state.toggleFeed({ keyboard: true });
  if (inside) document.getElementById(FEED_BUTTON_ID)?.focus();
};

/* ↑ / ↓ move between cars only while one is pinned; otherwise they scroll the page */
const neighbour = (
  { shiftKey }: KeyboardEvent,
  { state, direction }: { state: ReplayState; direction: 1 | -1 }
): Shortcut | undefined =>
  state.pinned === null || shiftKey ? undefined : s => s.pinNeighbour(direction);

const shortcutFor = (event: KeyboardEvent, state: ReplayState): Shortcut | undefined => {
  switch (event.key) {
    case ' ':
      return event.repeat ? undefined : s => s.toggle();
    case 'ArrowLeft':
      return event.shiftKey ? s => s.seekLap(-1) : s => s.seekBy(-SEEK_STEP);
    case 'ArrowRight':
      return event.shiftKey ? s => s.seekLap(1) : s => s.seekBy(SEEK_STEP);
    case 'ArrowUp':
      return neighbour(event, { state, direction: -1 });
    case 'ArrowDown':
      return neighbour(event, { state, direction: 1 });
    case ',':
      return s => s.stepSpeed(-1);
    case '.':
      return s => s.stepSpeed(1);
    case 'n':
    case 'N':
      return s => s.seekMoment(1);
    case 'p':
    case 'P':
      return s => s.seekMoment(-1);
    case 'f':
    case 'F':
      return event.repeat ? undefined : toggleFeed;
    case 'm':
    case 'M':
      return () => toggleSoundMuted();
    default:
      return undefined;
  }
};

/* The focused element handles this key itself */
const keyTaken = (event: KeyboardEvent) => {
  if (!(event.target instanceof Element)) return false;
  if (event.key === ' ') return event.target.closest(SPACE_TAKEN) !== null;
  const isVertical = event.key === 'ArrowUp' || event.key === 'ArrowDown';
  if (isVertical && event.target.closest(SCROLLER)) return true;
  if (event.key.startsWith('Arrow')) return event.target.closest(ARROWS_TAKEN) !== null;
  return event.target.closest(TEXT_ENTRY) !== null;
};

/*
 * The replay's keyboard shortcuts, anywhere on the page: Space play / pause, ← / → seek 10 s,
 * Shift + ← / → previous / next lap, ↑ / ↓ the car ahead / behind (with one pinned), `,` / `.` slower / faster, N / P next / previous key
 * moment, F the race feed, M mute / unmute. They leave alone keys with Ctrl, Alt or Cmd, typing, and keys the focused control uses itself (Space on
 * a button, arrows in a radio group or on the scrubber). The listener lives in an effect, so a
 * page Next.js keeps hidden doesn't hear them.
 */
export const useReplayShortcuts = () => {
  const store = useReplayStoreApi();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const shortcut = shortcutFor(event, store.getState());
      if (!shortcut || keyTaken(event)) return;
      event.preventDefault();
      shortcut(store.getState());
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [store]);
};
