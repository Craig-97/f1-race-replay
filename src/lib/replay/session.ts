import { DecodedTimeline } from './decode';
import { FeedEvent, raceFeed } from './feed';
import { formatRaceClock } from './format';
import { keyMoments, Moment } from './moments';
import { towerAt, TowerView } from './tower';

/*
 * What the player needs to know about the kind of session it plays. A race's is the default; a
 * qualifying session's (`~/lib/qualifying`) is loaded by its own pages only.
 */
export interface SessionKind {
  /* Everything the tower and the header show at `time` (seconds from t0) */
  towerAt: (timeline: DecodedTimeline, time: number) => TowerView;
  feed: (timeline: DecodedTimeline) => FeedEvent[];
  moments: (timeline: DecodedTimeline) => Moment[];
  /* Where Shift + arrows go (seconds), oldest first: a race's laps, qualifying's parts */
  stops: (timeline: DecodedTimeline) => number[];
  /* The scrubber's value in words */
  describe: (timeline: DecodedTimeline, view: TowerView) => string;
  /* What the first row is doing, after its driver's code: "leads"; null for nothing yet */
  lead: (view: TowerView) => string | null;
  feedName: string;
  /* What the tower's figures show as the replay opens */
  figures: 'interval' | 'leader';
}

export const RACE_SESSION: SessionKind = {
  towerAt,
  feed: raceFeed,
  moments: keyMoments,
  stops: timeline => timeline.leaderLaps,
  describe: ({ totalLaps }, { lap, clock }) =>
    `Lap ${lap} of ${totalLaps}, ${formatRaceClock(clock)}`,
  lead: ({ clock }) => (clock < 0 ? null : 'leads'),
  feedName: 'Race feed',
  figures: 'interval'
};
