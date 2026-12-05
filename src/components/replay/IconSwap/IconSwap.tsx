'use client';

import { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { INSTANT, PLAY_ICON_SPRING } from '~/constants';
import { cn } from '~/lib/cn';

interface IconSwapProps {
  /* Which icon is shown: a new key swaps it */
  iconKey: string;
  /* The box both icons share, e.g. "size-3.5" */
  className: string;
  children: ReactNode;
}

/* A control's icon, cross-fading and growing into place as it changes */
export const IconSwap = ({ iconKey, className, children }: IconSwapProps) => {
  const reduceMotion = useReducedMotion();

  return (
    <span className={cn('grid place-items-center *:[grid-area:1/1]', className)}>
      <AnimatePresence initial={false}>
        <motion.span
          key={iconKey}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={reduceMotion ? INSTANT : PLAY_ICON_SPRING}
          className="grid place-items-center">
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};
