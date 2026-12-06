'use client';

import { Ref } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { TOWER_REORDER_SPRING } from '~/constants';
import { usePositionFlash } from '~/hooks';
import { cn } from '~/lib/cn';
import { ReplayDriver } from '~/lib/replay';
import { TeamDot } from '../TeamDot';
import { TowerName } from '../TowerName';
import { TowerPosition } from '../TowerPosition';
import { ROW_CLASS, ROW_VARIANTS } from './constants';

interface PreviewTowerRowProps {
  /* For `AnimatePresence mode="popLayout"`, which measures a leaving row */
  ref?: Ref<HTMLLIElement>;
  driver: ReplayDriver;
  position: number;
  gridPosition: number;
  /* False after a jump back to the grid: the row is simply in its place */
  animate: boolean;
}

const spoken = (gained: number) => {
  const places = Math.abs(gained);
  return `${gained > 0 ? 'up' : 'down'} ${places} ${places === 1 ? 'place' : 'places'} from the grid`;
};

/*
 * One of the landing preview's top five, with the places gained or lost since the grid. Slides to
 * its new place when the order changes, with a flash on the position.
 */
export const PreviewTowerRow = ({
  ref,
  driver,
  position,
  gridPosition,
  animate
}: PreviewTowerRowProps) => {
  const reduceMotion = useReducedMotion();
  const flash = usePositionFlash(position, { enabled: animate && !reduceMotion });
  const gained = gridPosition - position;

  return (
    <motion.li
      ref={ref}
      layout={animate && !reduceMotion ? 'position' : false}
      variants={ROW_VARIANTS}
      initial={animate ? 'entering' : false}
      animate="shown"
      exit="gone"
      transition={TOWER_REORDER_SPRING}
      // Opaque, and the car gaining a place on top, so rows swapping don't print over each other
      className={cn(ROW_CLASS, flash?.kind === 'gain' && 'z-1')}>
      <TowerPosition position={position} flash={flash} />
      <TeamDot driver={driver} />
      <TowerName driver={driver} />
      {gained === 0 ? null : (
        <span
          className={cn(
            'text-right num text-xs leading-none',
            gained > 0 ? 'text-gain' : 'text-loss'
          )}>
          <span aria-hidden="true">
            {gained > 0 ? '+' : '−'}
            {Math.abs(gained)}
          </span>
          <span className="sr-only">{spoken(gained)}</span>
        </span>
      )}
    </motion.li>
  );
};
