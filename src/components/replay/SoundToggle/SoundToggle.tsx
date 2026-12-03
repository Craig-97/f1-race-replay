'use client';

import { useId, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SoundOffIcon, SoundOnIcon } from '~/components/ui';
import {
  GANTRY_ENTER_SPRING,
  GANTRY_EXIT_SPRING,
  GANTRY_FADE,
  GANTRY_OFFSCREEN,
  INSTANT,
  PLAY_ICON_SPRING
} from '~/constants';
import { useSoundMuted, useStartLights } from '~/hooks';
import { BUTTON_CLASS, SOUND_TOGGLE_CLASS } from './constants';

/*
 * The mute button in the map panel's corner. Its name stays "Mute sound" and `aria-pressed` says
 * whether it is on, so a screen reader doesn't hear the name change under it. The setting is
 * saved and shared by every replay. It is shown while the start can still play (from the grid
 * until the gantry has left), springing in and away like the gantry; `M` mutes either way. If it
 * has focus when it would leave (keyboard or click), it stays until focus moves on, so focus
 * never drops to the page.
 * Phones draw it at 32px with a 44px tap area.
 */
export const SoundToggle = () => {
  const { muted, toggleMuted } = useSoundMuted();
  const { open } = useStartLights();
  const reduceMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const noteId = useId();

  return (
    <AnimatePresence>
      {open || focused ? (
        <motion.div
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
            type="button"
            aria-label="Mute sound"
            aria-pressed={muted}
            aria-describedby={noteId}
            title={muted ? 'Unmute sound' : 'Mute sound'}
            onClick={toggleMuted}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              // Switching windows blurs the button without moving focus off it
              if (document.hasFocus()) setFocused(false);
            }}
            className={BUTTON_CLASS}>
            <span className="grid size-5 place-items-center *:[grid-area:1/1]">
              <AnimatePresence initial={false}>
                <motion.span
                  key={muted ? 'off' : 'on'}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={reduceMotion ? INSTANT : PLAY_ICON_SPRING}
                  className="grid place-items-center">
                  {muted ? <SoundOffIcon /> : <SoundOnIcon />}
                </motion.span>
              </AnimatePresence>
            </span>
          </button>
          <span id={noteId} className="sr-only">
            Start sounds play at 1&times; and 2&times;.
          </span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};
