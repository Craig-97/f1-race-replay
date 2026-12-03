'use client';

import { motion } from 'motion/react';
import { LIGHT_ON_SPRING } from '~/constants';
import {
  CORE_CLASS,
  CORE_FADE,
  CORE_ON,
  GLOW_CLASS,
  GLOW_FADE,
  GLOW_ON,
  INSTANT,
  LAMP_CLASS,
  LAMP_CORE_START,
  LAMP_GLOW_START,
  LAMP_OFF,
  LIGHTS_OUT_FADE
} from './constants';
import { forSpeed } from './forSpeed';

interface StartLightsLampProps {
  lit: boolean;
  speed: number;
  reduced: boolean;
}

/*
 * One round lamp: a dark housing, a red core and a glow behind it. Both layers spring on (from
 * their start scale every time, so a lamp that comes back on still overshoots) and fade out
 * together; only `transform` and `opacity` change. The layers start in their off state, so a lamp
 * that mounts already lit (a seek into the sequence) springs on with the others.
 */
export const StartLightsLamp = ({ lit, speed, reduced }: StartLightsLampProps) => {
  const on = (fade: typeof CORE_FADE | typeof GLOW_FADE) => ({
    scale: forSpeed(LIGHT_ON_SPRING, speed),
    opacity: forSpeed(fade, speed)
  });
  const off = forSpeed(LIGHTS_OUT_FADE, speed);
  const coreTransition = lit ? on(CORE_FADE) : off;
  const glowTransition = lit ? on(GLOW_FADE) : off;

  return (
    <div data-lit={lit} className={LAMP_CLASS}>
      <motion.span
        initial={LAMP_GLOW_START}
        animate={lit ? GLOW_ON : LAMP_OFF}
        transition={reduced ? INSTANT : glowTransition}
        className={GLOW_CLASS}
      />
      <motion.span
        initial={LAMP_CORE_START}
        animate={lit ? CORE_ON : LAMP_OFF}
        transition={reduced ? INSTANT : coreTransition}
        className={CORE_CLASS}
      />
    </div>
  );
};
