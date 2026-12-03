'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTrackStatusTint } from '~/hooks';
import {
  BED,
  CENTRE,
  FLASH_COLOUR,
  FLASH_KEYFRAMES,
  FLASH_SECONDS,
  FLASH_TIMES,
  INSTANT,
  TINT_FADE,
  TINTS
} from './constants';

const LINE = {
  fill: 'none',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  vectorEffect: 'non-scaling-stroke'
} as const;

const Lines = ({ path, colour }: { path: string; colour: string }) => (
  <>
    <path d={path} stroke={colour} {...BED} {...LINE} />
    <path d={path} stroke={colour} {...CENTRE} {...LINE} />
  </>
);

/*
 * The track in the colour of a Safety Car, Virtual Safety Car or red flag, and a brief green flash
 * when the race goes back to green. Overlay copies of the track line that only fade (opacity),
 * drawn under the cars. Decorative: the status chip announces the status. With reduced motion the
 * tint switches instantly and the flash is a static green for the same time.
 */
export const TrackStatusTint = ({ path }: { path: string }) => {
  const { status, flash } = useTrackStatusTint();
  const reduceMotion = useReducedMotion();
  const colour = TINTS[status];

  return (
    <g aria-hidden="true">
      <AnimatePresence>
        {colour ? (
          <motion.g
            key={colour}
            data-tint={status}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reduceMotion ? INSTANT : TINT_FADE}>
            <Lines path={path} colour={colour} />
          </motion.g>
        ) : null}
      </AnimatePresence>
      {flash.active ? (
        <motion.g
          key={flash.id}
          data-flash=""
          initial={{ opacity: reduceMotion ? 1 : 0 }}
          animate={{ opacity: reduceMotion ? 1 : FLASH_KEYFRAMES }}
          transition={
            reduceMotion
              ? INSTANT
              : { duration: FLASH_SECONDS, times: FLASH_TIMES, ease: 'easeOut' }
          }>
          <Lines path={path} colour={FLASH_COLOUR} />
        </motion.g>
      ) : null}
    </g>
  );
};
