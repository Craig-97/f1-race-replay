'use client';

import { m } from 'motion/react';
import { StopwatchIcon, WarningIcon } from '~/components/ui';
import { TOWER_BADGE_ENTER } from '~/constants';
import { TowerRow } from '~/lib/replay';
import { badgesOf, TowerBadge } from './badges';

const Mark = ({ kind, text }: TowerBadge) => {
  if (kind === 'investigation') return <WarningIcon className="text-flag-yellow" />;
  if (kind === 'fastest') return <StopwatchIcon className="text-fastest" />;
  return (
    <span
      aria-hidden="true"
      className="flex h-5 items-center rounded-sm bg-flag-yellow px-1.5 font-display text-sm leading-none font-bold text-bg tabular-nums">
      {text}
    </span>
  );
};

/* A penalty to serve, an investigation and the fastest lap, between a row's name and its time */
export const TowerBadges = ({ row }: { row: TowerRow }) => {
  const badges = badgesOf(row);
  if (badges.length === 0) return null;

  return (
    <span className="flex shrink-0 items-center gap-1">
      {badges.map(badge => (
        <m.span
          key={badge.kind}
          title={badge.label}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={TOWER_BADGE_ENTER}>
          <Mark {...badge} />
          <span className="sr-only">{badge.label}</span>
        </m.span>
      ))}
    </span>
  );
};
