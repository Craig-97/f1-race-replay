import { TrackShape } from '~/lib/track';

export type TyreCompound = 'soft' | 'medium' | 'hard' | 'intermediate' | 'wet' | 'unknown';

export type TrackStatusKind = 'sc' | 'vsc' | 'red';

export type FinishStatus = 'finished' | 'dnf' | 'dns' | 'dsq';

/* 'approximate': the race's location data is coarse or out of sync with the timing */
export type PositionQuality = 'good' | 'approximate';

export interface ReplayDriver {
  number: number;
  /* "VER" */
  code: string;
  /* "Max Verstappen" */
  name: string;
  /* "Verstappen", "De Vries" */
  surname: string;
  team: string;
  /* "#RRGGBB" */
  colour: string;
  /* Teammates share a colour: the lower car number is solid, the other a ring */
  marker: 'solid' | 'ring';
}

/*
 * The payload's shape; the player rejects any other. 2: `gaps.intervals`, gaps delta-encoded.
 * 3: `drivers[].surname`
 */
export const REPLAY_VERSION = 3;

/*
 * Everything the replay player needs, built on the server from OpenF1. Times are tenths of a
 * second from `t0` unless noted; distances are metres.
 */
export interface ReplayTimeline {
  version: typeof REPLAY_VERSION;
  sessionKey: number;
  /* ISO time of replay t = 0, 10 s before lights out */
  t0: string;
  /* Seconds */
  duration: number;
  /* Seconds from t0 */
  lightsOut: number;
  totalLaps: number;
  /* 'approximate' shows a note: "Approximate positions: this race's tracking data is limited." */
  positionQuality: PositionQuality;
  track: TrackShape;
  drivers: ReplayDriver[];
  /* Distance along the track once a second from t0, delta-encoded; ends when the car retires */
  progress: Record<number, number[]>;
  /* Each lap's start time; index 0 is lap 1 */
  laps: Record<number, number[]>;
  /* [time, driver, position]; the grid order comes first at time 0 */
  positions: [number, number, number][];
  /*
   * OpenF1's gap to the leader (`values`) and to the car ahead (`intervals`) every `step`
   * tenths, in tenths; negative = laps down; null = unknown. Delta-encoded run by run
   * (`deltaEncodeGaps`): a null stays null and the value after it is written in full
   */
  gaps: {
    step: 40;
    values: Record<number, (number | null)[]>;
    intervals: Record<number, (number | null)[]>;
  };
  /* [driver, first lap, last lap, compound] */
  stints: [number, number, number, TyreCompound][];
  /* [driver, pit exit time (OpenF1's `date`: when the car leaves the lane), tenths in the lane] */
  pits: [number, number, number][];
  /* [from, to, kind] */
  trackStatus: [number, number, TrackStatusKind][];
  chequered: number;
  classification: { driver: number; position: number | null; status: FinishStatus }[];
}
