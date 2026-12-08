import { TrackShape } from '~/lib/track';
import { deltaDecode, deltaDecodeGaps } from './encode';
import {
  FinishStatus,
  PositionQuality,
  ReplayDriver,
  ReplayTimeline,
  TrackStatusKind,
  TyreCompound
} from './types';

/* A car's position changes, oldest first: `positions[i]` from `times[i]` (seconds) */
interface PositionEvents {
  times: number[];
  positions: number[];
}

export interface StintSpan {
  firstLap: number;
  lastLap: number;
  compound: TyreCompound;
  /* Laps on the tyre when it was fitted; null if unknown */
  tyreAgeAtStart: number | null;
}

/* From and to, in seconds from t0 */
interface Span {
  from: number;
  to: number;
}

interface TrackStatusSpan extends Span {
  kind: TrackStatusKind;
}

/*
 * The timeline as the player reads it: decoded once when it arrives, then never changed. Every
 * time is in seconds from `t0` (the payload's tenths divided by ten), grouped by car number.
 */
export interface DecodedTimeline {
  sessionKey: number;
  t0: string;
  duration: number;
  lightsOut: number;
  totalLaps: number;
  positionQuality: PositionQuality;
  track: TrackShape;
  drivers: ReplayDriver[];
  /* Metres from the timing line once a second from t0; the series stops when the car retires */
  progress: Record<number, Float32Array>;
  /* When each lap started, lap 1 first */
  laps: Record<number, number[]>;
  /* When the leader started each lap (the first car to start it), lap 1 first */
  leaderLaps: number[];
  positions: Record<number, PositionEvents>;
  /* Gap to the leader every `gapStep` seconds from t0, in tenths; negative = laps down */
  gaps: Record<number, (number | null)[]>;
  /* OpenF1's gap to the car ahead, on the same steps and in the same units as `gaps` */
  intervals: Record<number, (number | null)[]>;
  gapStep: number;
  stints: Record<number, StintSpan[]>;
  /* Time in the pit lane */
  pits: Record<number, Span[]>;
  trackStatus: TrackStatusSpan[];
  chequered: number;
  classification: { driver: number; position: number | null; status: FinishStatus }[];
}

const seconds = (tenths: number) => tenths / 10;

/* The first start of each lap by any car */
const leaderLapStarts = (laps: Record<number, number[]>) => {
  const starts: number[] = [];
  Object.values(laps).forEach(own =>
    own.forEach((start, index) => {
      starts[index] = Math.min(starts[index] ?? Infinity, start);
    })
  );
  return starts;
};

/* Undoes the server's compact encoding (see `buildReplayTimeline`) */
export const decodeTimeline = (timeline: ReplayTimeline): DecodedTimeline => {
  const numbers = timeline.drivers.map(driver => driver.number);
  const perDriver = <T>(value: (driver: number) => T): Record<number, T> =>
    Object.fromEntries(numbers.map(driver => [driver, value(driver)]));

  const laps = perDriver(driver => (timeline.laps[driver] ?? []).map(seconds));

  const positions = perDriver((): PositionEvents => ({ times: [], positions: [] }));
  timeline.positions.forEach(([time, driver, position]) => {
    positions[driver] ??= { times: [], positions: [] };
    positions[driver].times.push(seconds(time));
    positions[driver].positions.push(position);
  });

  const stints = perDriver((): StintSpan[] => []);
  timeline.stints.forEach(([driver, firstLap, lastLap, compound, tyreAgeAtStart]) => {
    stints[driver] ??= [];
    stints[driver].push({ firstLap, lastLap, compound, tyreAgeAtStart });
  });

  const pits = perDriver((): Span[] => []);
  // `time` is the pit exit (OpenF1's `date`), so the car is in the lane for `lane` before it
  timeline.pits.forEach(([driver, time, lane]) => {
    pits[driver] ??= [];
    pits[driver].push({ from: seconds(time - lane), to: seconds(time) });
  });

  return {
    sessionKey: timeline.sessionKey,
    t0: timeline.t0,
    duration: timeline.duration,
    lightsOut: timeline.lightsOut,
    totalLaps: timeline.totalLaps,
    positionQuality: timeline.positionQuality,
    track: timeline.track,
    drivers: timeline.drivers,
    progress: perDriver(driver => deltaDecode(timeline.progress[driver] ?? [])),
    laps,
    leaderLaps: leaderLapStarts(laps),
    positions,
    gaps: perDriver(driver => deltaDecodeGaps(timeline.gaps.values[driver] ?? [])),
    intervals: perDriver(driver => deltaDecodeGaps(timeline.gaps.intervals[driver] ?? [])),
    gapStep: seconds(timeline.gaps.step),
    stints,
    pits,
    trackStatus: timeline.trackStatus.map(([from, to, kind]) => ({
      from: seconds(from),
      to: seconds(to),
      kind
    })),
    chequered: seconds(timeline.chequered),
    classification: timeline.classification
  };
};
