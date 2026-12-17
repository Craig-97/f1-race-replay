import { DecodedTimeline } from './decode';
import { lastAtOrBefore } from './interpolate';
import { TrackStatusKind } from './types';

export type TrackStatus = 'green' | TrackStatusKind | 'chequered';

/*
 * The leader's lap at `time` (seconds from t0): how many laps the first car has started, from
 * lap 1 on the grid up to the race's lap count.
 */
export const lapAt = (timeline: DecodedTimeline, time: number) => {
  const started = lastAtOrBefore(timeline.leaderLaps, time) + 1;
  return Math.min(Math.max(started, 1), timeline.totalLaps);
};

/* A change that earns the track map's brief green flash: back to green from SC, VSC or red */
export const isGreenFlash = ({ from, to }: { from: TrackStatus; to: TrackStatus }) =>
  to === 'green' && (from === 'sc' || from === 'vsc' || from === 'red');

/*
 * The track status chip at `time`: the chequered flag once it falls, else any SC, VSC or red flag
 */
export const trackStatusAt = (timeline: DecodedTimeline, time: number): TrackStatus => {
  if (time >= timeline.chequered) return 'chequered';
  const period = timeline.trackStatus.findLast(({ from, to }) => from <= time && time < to);
  return period?.kind ?? 'green';
};
