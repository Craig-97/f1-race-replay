import { SessionKind } from '~/lib/replay';
import { formatTimeLeft, partName, qualifyingOf } from './clock';
import { qualifyingFeed, qualifyingMoments } from './feed';
import { qualifyingTowerAt } from './tower';

/* How the player plays a qualifying session */
export const QUALIFYING_SESSION: SessionKind = {
  towerAt: qualifyingTowerAt,
  feed: qualifyingFeed,
  moments: qualifyingMoments,
  // The replay reaches a part a few seconds before it starts
  stops: timeline => [
    0,
    ...qualifyingOf(timeline)
      .parts.slice(0, -1)
      .map(({ end }) => end / 10)
  ],
  describe: (timeline, { part = 0, left = 0 }) =>
    `${partName(qualifyingOf(timeline), part)}, ${formatTimeLeft(left)} left`,
  lead: ({ rows }) => (rows[0]?.best == null ? null : 'fastest'),
  feedName: 'Session feed',
  figures: 'leader'
};
