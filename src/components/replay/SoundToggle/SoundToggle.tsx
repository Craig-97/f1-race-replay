'use client';

import { useId } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SoundOffIcon, SoundOnIcon } from '~/components/ui';
import { PLAY_ICON_SPRING } from '~/constants';
import { useSoundMuted } from '~/hooks/useSoundMuted';

/*
 * The mute button in the map panel's corner. Its name stays "Mute sound" and `aria-pressed` says
 * whether it is on, so a screen reader doesn't hear the name change under it. The setting is
 * saved and shared by every replay.
 */
export const SoundToggle = () => {
  const { muted, toggleMuted } = useSoundMuted();
  const reduceMotion = useReducedMotion();
  const noteId = useId();

  return (
    <>
      <button
        type="button"
        aria-label="Mute sound"
        aria-pressed={muted}
        aria-describedby={noteId}
        title={muted ? 'Unmute sound' : 'Mute sound'}
        onClick={toggleMuted}
        className="absolute top-2 right-2 grid size-11 cursor-pointer place-items-center rounded-full border border-line-strong bg-bg/80 text-muted backdrop-blur-md transition-colors hover:text-text focus-visible:focus-ring-inset sm:top-3 sm:right-3">
        <span className="grid size-5 place-items-center *:[grid-area:1/1]">
          <AnimatePresence initial={false}>
            <motion.span
              key={muted ? 'off' : 'on'}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={reduceMotion ? { duration: 0 } : PLAY_ICON_SPRING}
              className="grid place-items-center">
              {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            </motion.span>
          </AnimatePresence>
        </span>
      </button>
      <span id={noteId} className="sr-only">
        Start sounds play at 1&times; and 2&times;.
      </span>
    </>
  );
};
