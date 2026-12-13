'use client';

import { useShallow } from 'zustand/react/shallow';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useReplayStore } from '~/state/replay';

/*
 * Light rain over the map panel while the latest weather reading at the replay's moment says it's
 * raining (on or off, as OpenF1 reports it). The streaks fall while the replay plays and stand
 * still while it is paused or the scrubber is held. Nothing is drawn with reduced motion: the
 * weather chip still says "Rain". Decorative.
 */
export const RainOverlay = () => {
  const reduceMotion = useReducedMotion();
  const { raining, falling } = useReplayStore(
    useShallow(s => ({
      raining: s.timeline.weather[s.tower.weather]?.raining ?? false,
      falling: s.playing && !s.scrubbing
    }))
  );

  if (reduceMotion) return null;

  return (
    <AnimatePresence>
      {raining ? (
        <motion.div
          key="rain"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.6, ease: 'easeOut' } }}
          exit={{ opacity: 0, transition: { duration: 0.8, ease: 'easeOut' } }}
          className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            data-paused={!falling}
            className="absolute inset-x-0 top-[calc(var(--rain-tile)*-1)] bottom-0 rain-layer rain-far"
          />
          <div
            data-paused={!falling}
            className="absolute inset-x-0 top-[calc(var(--rain-tile)*-1)] bottom-0 rain-layer rain-near"
          />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};
