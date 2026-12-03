'use client';

import { useShallow } from 'zustand/react/shallow';
import { AnimatePresence, motion } from 'motion/react';
import { PlayIcon } from '~/components/ui';
import { useReplayStore } from '~/state/replay';

/*
 * The large Play button over the map while the replay waits on the grid; it fades away once
 * playback starts. A pointer shortcut for the controls' Play button, so it is hidden from
 * screen readers and the Tab order (which reach that one).
 */
export const PlayOverlay = () => {
  const { waiting, play } = useReplayStore(
    useShallow(s => ({
      // Every clock move outside playback comes with a store change, so this stays current
      waiting: !s.playing && !s.ended && s.clock.get() === 0,
      play: s.play
    }))
  );

  return (
    <AnimatePresence>
      {waiting ? (
        <motion.div
          key="play"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="pointer-events-none absolute inset-0 grid place-items-center">
          <motion.button
            type="button"
            aria-hidden="true"
            tabIndex={-1}
            onClick={play}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            className="pointer-events-auto grid size-16 cursor-pointer place-items-center rounded-full bg-text shadow-[0_8px_32px_rgb(0_0_0/0.6)] sm:size-20">
            <PlayIcon className="ml-1 size-6 sm:size-7" />
          </motion.button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};
