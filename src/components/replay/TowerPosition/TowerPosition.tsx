'use client';

import { motion } from 'motion/react';
import { usePositionFlash } from '~/hooks';
import { cn } from '~/lib/cn';

const FLASH_COLOURS = { gain: 'bg-gain', loss: 'bg-loss' };

interface TowerPositionProps {
  position: number;
  /* From `usePositionFlash`: set when the position has just changed */
  flash: ReturnType<typeof usePositionFlash>;
}

/* A tower row's position, flashing green or red for a place gained or lost */
export const TowerPosition = ({ position, flash }: TowerPositionProps) => (
  <span className="relative text-right font-display text-base leading-none font-bold italic">
    {flash ? (
      <motion.span
        key={flash.id}
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.6, 0] }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className={cn('absolute -inset-x-1 -inset-y-1.5 rounded-sm', FLASH_COLOURS[flash.kind])}
      />
    ) : null}
    <span className="relative">{position}</span>
  </span>
);
