'use client';

import { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ENTRANCE_SPRING, REDUCED_FADE } from '~/constants';

interface EntranceItemProps {
  children: ReactNode;
  className?: string;
}

/* One step of an Entrance. Reduced motion: MotionConfig drops the rise, and it fades quickly. */
export const EntranceItem = ({ children, className }: EntranceItemProps) => {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        shown: { opacity: 1, y: 0, transition: reduceMotion ? REDUCED_FADE : ENTRANCE_SPRING }
      }}
      className={className}>
      {children}
    </motion.div>
  );
};
