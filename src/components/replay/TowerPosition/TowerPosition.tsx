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

/*
 * A tower row's position in a box the full height of the row, the number centred, so the tower's
 * left edge is even for 1 and 22. Flashes green or red over the whole box for a place gained or
 * lost. The row's grid gives the box its width.
 */
export const TowerPosition = ({ position, flash }: TowerPositionProps) => (
  <span className="relative grid place-items-center self-stretch overflow-hidden rounded-l-md bg-panel-hover font-display text-base leading-none font-bold italic tabular-nums">
    {flash ? (
      <motion.span
        key={flash.id}
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.6, 0] }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className={cn('absolute inset-0', FLASH_COLOURS[flash.kind])}
      />
    ) : null}
    <span className="relative">{position}</span>
  </span>
);
