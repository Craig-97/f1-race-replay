'use client';

import { m } from 'motion/react';
import { StopwatchIcon } from '~/components/ui';
import { TOWER_BADGE_ENTER } from '~/constants';
import { cn } from '~/lib/cn';
import { TowerRow } from '~/lib/replay';
import { badgesOf, TowerBadge } from './badges';

const LOOKS: Record<TowerBadge['kind'], string> = {
  penalty: 'rounded-sm bg-flag-yellow px-1 text-bg',
  investigation: 'w-4 rounded-sm border border-flag-yellow text-flag-yellow',
  fastest: 'text-fastest'
};

/* A penalty to serve, an investigation and the fastest lap, between a row's name and its time */
export const TowerBadges = ({ row }: { row: TowerRow }) => {
  const badges = badgesOf(row);
  if (badges.length === 0) return null;

  return (
    <span className="flex shrink-0 items-center gap-1">
      {badges.map(({ kind, text, label }) => (
        <m.span
          key={kind}
          title={label}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={TOWER_BADGE_ENTER}
          className={cn(
            'inline-flex h-4 items-center justify-center font-display text-xs leading-none font-bold tabular-nums',
            LOOKS[kind]
          )}>
          <span aria-hidden="true">{text || <StopwatchIcon />}</span>
          <span className="sr-only">{label}</span>
        </m.span>
      ))}
    </span>
  );
};
