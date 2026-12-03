'use client';

import { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ENTRANCE_STAGGER } from '~/constants';

interface EntranceProps {
  children: ReactNode;
  className?: string;
}

/*
 * Plays a page entrance once on mount: its EntranceItem children fade and rise in turn. Server
 * content passes through as children.
 */
export const Entrance = ({ children, className }: EntranceProps) => {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial="hidden"
      animate="shown"
      variants={{
        hidden: {},
        // Reduced motion: everything fades together
        shown: { transition: { staggerChildren: reduceMotion ? 0 : ENTRANCE_STAGGER } }
      }}
      className={className}>
      {children}
    </motion.div>
  );
};
