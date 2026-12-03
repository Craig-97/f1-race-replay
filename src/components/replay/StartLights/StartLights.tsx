'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { GANTRY_ENTER_SPRING, GANTRY_EXIT_SPRING } from '~/constants';
import { useStartLights } from '~/hooks';
import { LIGHT_COUNT } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';
import {
  BAR_CLASS,
  GANTRY_EXIT_FADE,
  GANTRY_FADE,
  GANTRY_OFFSCREEN,
  HOUSING_CLASS,
  INSTANT,
  WRAPPER_CLASS
} from './constants';
import { forSpeed } from './forSpeed';
import { StartLightsLamp } from './StartLightsLamp';

const COLUMNS = Array.from({ length: LIGHT_COUNT }, (_, index) => index + 1);

/*
 * The start-light gantry over the top of the map: slides in 0.6 s before the first light, one
 * column of two lamps lights each second, all go out together at lights out, and it slides away
 * a second later. Driven by the replay clock (see `useStartLights`), so it is right at every
 * speed, when paused and after a seek. Decorative: the race clock tells screen readers.
 */
export const StartLights = () => {
  const { shown, lit } = useStartLights();
  const speed = useReplayStore(s => s.speed);
  const reduced = useReducedMotion() ?? false;

  const enter = reduced
    ? INSTANT
    : { y: forSpeed(GANTRY_ENTER_SPRING, speed), opacity: forSpeed(GANTRY_FADE, speed) };
  const exit = reduced
    ? INSTANT
    : { y: forSpeed(GANTRY_EXIT_SPRING, speed), opacity: forSpeed(GANTRY_EXIT_FADE, speed) };

  return (
    <div aria-hidden="true" className={WRAPPER_CLASS}>
      <AnimatePresence>
        {shown ? (
          <motion.div
            key="gantry"
            initial={GANTRY_OFFSCREEN}
            animate={{ y: 0, opacity: 1 }}
            exit={{ ...GANTRY_OFFSCREEN, transition: exit }}
            transition={enter}
            className={BAR_CLASS}>
            {COLUMNS.map(column => (
              <div key={column} className={HOUSING_CLASS}>
                <StartLightsLamp lit={lit >= column} speed={speed} reduced={reduced} />
                <StartLightsLamp lit={lit >= column} speed={speed} reduced={reduced} />
              </div>
            ))}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
