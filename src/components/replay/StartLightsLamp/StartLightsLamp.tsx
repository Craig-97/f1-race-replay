'use client';

import { motion } from 'motion/react';
import { LIGHT_ON_SPRING } from '~/constants/motion';
import {
  CORE_CLASS,
  CORE_FADE,
  GLOW_CLASS,
  GLOW_FADE,
  INSTANT,
  LAMP_CLASS,
  LAMP_CORE_START,
  LAMP_GLOW_START,
  LAMP_OFF,
  LAMP_ON,
  LIGHTS_OUT_FADE
} from '../StartLights/constants';
import { forSpeed } from '../StartLights/forSpeed';

interface StartLightsLampProps {
  lit: boolean;
  speed: number;
  reduced: boolean;
}

/*
 * One round lamp: a dark housing, a red core and a glow behind it. Both layers spring on and fade
 * out together; only `transform` and `opacity` change. The layers start in their off state, so a
 * lamp that mounts already lit (a seek into the sequence) still springs on with the others.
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
        animate={lit ? LAMP_ON : LAMP_OFF}
        transition={reduced ? INSTANT : glowTransition}
        className={GLOW_CLASS}
      />
      <motion.span
        initial={LAMP_CORE_START}
        animate={lit ? LAMP_ON : LAMP_OFF}
        transition={reduced ? INSTANT : coreTransition}
        className={CORE_CLASS}
      />
    </div>
  );
};
