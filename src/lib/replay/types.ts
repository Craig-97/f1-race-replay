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
  /* F1's headshot (`DriverPhoto`); null when OpenF1 has none */
  photo: string | null;
}

/* A part of a qualifying session: Q1, Q2 or Q3. Times are tenths from t0 */
export interface QualifyingPart {
  start: number;
  /* When time ran out, or the part was called off under a red flag */
  flag: number;
  /* When the last lap begun before the flag was over: from here on the official times show */
  settled: number;
  end: number;
  /* What its clock starts from */
  length: number;
  /* Red flags stop the clock: [from, to] */
  stops: [number, number][];
  /* It ended with the chequered flag */
  chequered: boolean;
}

/* What a qualifying replay has and a race doesn't. Times are tenths from t0, lap times ms */
export interface QualifyingTimeline {
  /* "SQ1" rather than "Q1" */
  sprint: boolean;
  parts: QualifyingPart[];
  /*
   * [time, driver, their best lap in the part from then on, or null for none]: a quicker lap, or
   * the one before it again when race control deletes it
   */
  times: [number, number, number | null][];
  /* [driver, lap] of the laps that began in the garage */
  outLaps: [number, number][];
  /* [time, driver, lap, when race control gave it back, or null if it didn't] */
  deleted: [number, number, number, number | null][];
  /* [time, driver] of cars that stopped on track and didn't come back */
  stopped: [number, number][];
  /*
   * [driver, official best in Q1, Q2 and Q3, the last part they reached (0 to 2)], in the order of
   * the result
   */
  results: [number, number | null, number | null, number | null, 0 | 1 | 2][];
}

/*
 * The payload's shape; the player rejects any other. 2: `gaps.intervals`, gaps delta-encoded.
 * 3: `drivers[].surname`. 4: `weather`, `sectors`, `lapTimes`, stint tyre age, `track.north`.
 * 5: `drivers[].photo`, `raceControl`, `radio`, `overtakes`, stationary times in `pits`
 */
export const REPLAY_VERSION = 5;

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
  /*
   * S1, S2, S3 of lap 1, then lap 2, …, flat, in whole milliseconds; null where OpenF1 has none.
   * Three per lap in `laps` (the slow lap after the flag left out).
   */
  sectors: Record<number, (number | null)[]>;
  /*
   * [lap, milliseconds or null] for only the laps whose time isn't the sum of their three
   * sectors. A lap not listed took that sum, or has no time when a sector is missing.
   */
  lapTimes: Record<number, [number, number | null][]>;
  /*
   * One reading a minute: [time, air °C ×10, track °C ×10, humidity %, wind m/s ×10, wind
   * direction (degrees it blows from, clockwise from north), rain 0 or 1], whole numbers, oldest
   * first. The first is the last reading at or before t0, its time clamped to 0. Empty when
   * OpenF1 has none.
   */
  weather: [number, number, number, number, number, number, 0 | 1][];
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
  /* [driver, first lap, last lap, compound, laps on the tyre when fitted (null if unknown)] */
  stints: [number, number, number, TyreCompound, number | null][];
  /*
   * [driver, pit exit time (OpenF1's `date`: when the car leaves the lane), tenths in the lane,
   * tenths standing still (null if unknown, as in every race before 2025)]
   */
  pits: [number, number, number, number | null][];
  /* [from, to, kind] */
  trackStatus: [number, number, TrackStatusKind][];
  chequered: number;
  /* [time, message as race control wrote it], without blue and sector-clear flags */
  raceControl: [number, string][];
  /* [time recorded, driver, MP3 url] */
  radio: [number, number, string][];
  /* [time, driver, driver passed, new position]: passes on track only (`onTrackPasses`) */
  overtakes: [number, number, number, number][];
  classification: { driver: number; position: number | null; status: FinishStatus }[];
  /*
   * Only on a qualifying session's replay, which leaves out the breaks between the parts: its times
   * run on from the end of one to the start of the next. It has no `positions`, `gaps` or
   * `overtakes`, `pits` is the time in the garage and `lightsOut` is the start of Q1.
   */
  qualifying?: QualifyingTimeline;
}
