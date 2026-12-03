import { useEffect } from 'react';
import { toggleSoundMuted } from '~/lib/preferences';
import { ReplayState, SEEK_STEP, useReplayStoreApi } from '~/state/replay';

/* Where typing happens: no shortcut fires there */
const TEXT_ENTRY =
  'input:not([type=radio],[type=checkbox],[type=range],[type=button],[type=submit],[type=reset]), textarea, select, [contenteditable]:not([contenteditable=false])';

/* Controls that Space already presses or ticks (the scrubber doesn't use it) */
const SPACE_TAKEN = `${TEXT_ENTRY}, button, summary, [role=button], input:not([type=range])`;

/* Controls that arrow keys already move (radio groups, sliders) */
const ARROWS_TAKEN = `${TEXT_ENTRY}, input`;

type Shortcut = (state: ReplayState) => void;

const shortcutFor = (event: KeyboardEvent): Shortcut | undefined => {
  switch (event.key) {
    case ' ':
      return event.repeat ? undefined : s => s.toggle();
    case 'ArrowLeft':
      return event.shiftKey ? s => s.seekLap(-1) : s => s.seekBy(-SEEK_STEP);
    case 'ArrowRight':
      return event.shiftKey ? s => s.seekLap(1) : s => s.seekBy(SEEK_STEP);
    case ',':
      return s => s.stepSpeed(-1);
    case '.':
      return s => s.stepSpeed(1);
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
  if (event.key.startsWith('Arrow')) return event.target.closest(ARROWS_TAKEN) !== null;
  return event.target.closest(TEXT_ENTRY) !== null;
};

/*
 * The replay's keyboard shortcuts, anywhere on the page: Space play / pause, ← / → seek 10 s,
 * Shift + ← / → previous / next lap, `,` / `.` slower / faster, M mute / unmute. They leave alone keys with
 * Ctrl, Alt or Cmd, typing, and keys the focused control uses itself (Space on a button,
 * arrows in a radio group or on the scrubber). The listener lives in an effect, so a page
 * Next.js keeps hidden doesn't hear them.
 */
export const useReplayShortcuts = () => {
  const store = useReplayStoreApi();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const shortcut = shortcutFor(event);
      if (!shortcut || keyTaken(event)) return;
      event.preventDefault();
      shortcut(store.getState());
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [store]);
};
