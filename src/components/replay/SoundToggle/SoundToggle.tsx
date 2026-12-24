'use client';

import { useId } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { SoundOffIcon, SoundOnIcon } from '~/components/ui';
import {
  GANTRY_ENTER_SPRING,
  GANTRY_EXIT_SPRING,
  GANTRY_FADE,
  GANTRY_OFFSCREEN,
  INSTANT
} from '~/constants';
import { useFocusHandoff, useSoundMuted, useStartLights } from '~/hooks';
import { useReplayStore } from '~/state/replay';
import { IconSwap } from '../IconSwap';
import { BUTTON_CLASS, SOUND_TOGGLE_CLASS } from './constants';

/*
 * The mute button in the map panel's corner. Its name stays "Mute sound" and `aria-pressed` says
 * whether it is on, so a screen reader doesn't hear the name change under it. The setting is
 * saved and shared by every replay. It is shown while there can be something to hear: all
 * through a race with team radio, else only from the grid until the gantry has left, springing in
 * and away like the gantry; `M` mutes either way. If it
 * has focus when it leaves (keyboard or click), focus moves to Play / Pause, so it never drops
 * to the page.
 * Phones draw it at 32px with a 44px tap area.
 */
export const SoundToggle = () => {
  const { muted, toggleMuted } = useSoundMuted();
  const { open: starting } = useStartLights();
  const hasRadio = useReplayStore(s => s.timeline.radio.length > 0);
  // Qualifying has no start lights, so only its radio can be heard
  const hasStart = useReplayStore(s => s.timeline.qualifying === undefined);
  const open = (starting && hasStart) || hasRadio;
  const start = hasRadio ? 'Start sounds and team radio play' : 'Start sounds play';
  const reduceMotion = useReducedMotion();
  const playButtonRef = useReplayStore(s => s.playButtonRef);
  const buttonRef = useFocusHandoff<HTMLButtonElement>({ leaving: !open, to: playButtonRef });
  const noteId = useId();

  return (
    <AnimatePresence>
      {open ? (
        <m.div
          key="sound"
          initial={GANTRY_OFFSCREEN}
          animate={{ y: 0, opacity: 1 }}
          exit={{
            ...GANTRY_OFFSCREEN,
            transition: reduceMotion ? INSTANT : { y: GANTRY_EXIT_SPRING, opacity: GANTRY_FADE }
          }}
          transition={reduceMotion ? INSTANT : { y: GANTRY_ENTER_SPRING, opacity: GANTRY_FADE }}
          className={SOUND_TOGGLE_CLASS}>
          <button
            ref={buttonRef}
            type="button"
            aria-label="Mute sound"
            aria-pressed={muted}
            aria-describedby={noteId}
            title={muted ? 'Unmute sound' : 'Mute sound'}
            onClick={toggleMuted}
            className={BUTTON_CLASS}>
            <IconSwap iconKey={muted ? 'off' : 'on'} className="size-5">
              {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            </IconSwap>
          </button>
          <span id={noteId} className="sr-only">
            {hasStart ? start : 'Team radio plays'} at 1&times; and 2&times;.
          </span>
        </m.div>
      ) : null}
    </AnimatePresence>
  );
};
