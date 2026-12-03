import { DecodedTimeline, StintSpan } from './decode';
import { lastAtOrBefore } from './interpolate';
import { lapAt, TrackStatus, trackStatusAt } from './status';
import { TyreCompound } from './types';

/* A time gap, or how many laps down */
export type Gap = { seconds: number } | { laps: number } | null;

export type CarStatus = 'running' | 'pit' | 'out' | 'dsq';

export interface TowerRow {
  driver: number;
  /* Place in the tower, from 1 */
  position: number;
  /* To the leader; `{ seconds: 0 }` for the leader */
  gap: Gap;
  /* To the car ahead; null for the leader and when either gap is unknown */
  interval: Gap;
  compound: TyreCompound;
  status: CarStatus;
}

/* What the tower, lap counter, status chip and race clock show at a moment of the replay */
export interface TowerView {
  rows: TowerRow[];
  lap: number;
  trackStatus: TrackStatus;
  /* Whole seconds since lights out; negative before it */
  clock: number;
}

interface Car {
  driver: number;
  position: number;
  /* When the car took its current position */
  since: number;
  gap: number | null;
  compound: TyreCompound;
  status: CarStatus;
}

/* Retired or disqualified: no gap, bottom of the tower */
const isGone = (car: { status: CarStatus }) => car.status === 'out' || car.status === 'dsq';

const UNKNOWN_POSITION = { position: Infinity, since: Infinity };

/* The car's last reported position at `time` */
const positionOf = (
  timeline: DecodedTimeline,
  { driver, time }: { driver: number; time: number }
) => {
  const events = timeline.positions[driver];
  const index = events ? lastAtOrBefore(events.times, time) : -1;
  if (index < 0) return UNKNOWN_POSITION;
  return { position: events.positions[index], since: events.times[index] };
};

/* The tyre for the car's current lap: the stint covering it, else the latest stint begun */
const compoundOf = (stints: StintSpan[], lap: number): TyreCompound => {
  const covering = stints.find(stint => stint.firstLap <= lap && lap <= stint.lastLap);
  const begun = stints.findLast(stint => stint.firstLap <= lap);
  return (covering ?? begun ?? stints[0])?.compound ?? 'unknown';
};

const statusOf = (
  timeline: DecodedTimeline,
  { driver, time }: { driver: number; time: number }
): CarStatus => {
  const finish = timeline.classification.find(result => result.driver === driver)?.status;
  // A finisher's series can stop a fraction of a second before the replay's rounded end
  const seriesEnded = time > (timeline.progress[driver]?.length ?? 0) - 1;
  const classifiedOut = finish !== undefined && time >= timeline.chequered;
  if (finish !== 'finished' && (seriesEnded || classifiedOut)) {
    return finish === 'dsq' ? 'dsq' : 'out';
  }
  if (time >= timeline.chequered) return 'running';
  const inPit = timeline.pits[driver]?.some(pit => pit.from <= time && time <= pit.to);
  return inPit ? 'pit' : 'running';
};

const carAt = (timeline: DecodedTimeline, { driver, time }: { driver: number; time: number }) => {
  const laps = timeline.laps[driver] ?? [];
  const lap = Math.max(lastAtOrBefore(laps, time) + 1, 1);
  const gaps = timeline.gaps[driver] ?? [];
  const gapIndex = Math.min(Math.floor(Math.max(time, 0) / timeline.gapStep), gaps.length - 1);
  return {
    driver,
    ...positionOf(timeline, { driver, time }),
    gap: gaps[gapIndex] ?? null,
    compound: compoundOf(timeline.stints[driver] ?? [], lap),
    status: statusOf(timeline, { driver, time })
  };
};

/*
 * Running cars by their last reported position; a tie (one car's update has arrived, the
 * other's not yet) keeps the car that held the place first ahead, so the order before the tie
 * stands. Retired cars go to the bottom.
 */
const byPosition = (a: Car, b: Car) =>
  Number(isGone(a)) - Number(isGone(b)) ||
  a.position - b.position ||
  a.since - b.since ||
  a.driver - b.driver;

/* After the chequered flag: the official classification */
const byClassification = (timeline: DecodedTimeline) => {
  const order = new Map(timeline.classification.map((result, index) => [result.driver, index]));
  return (a: Car, b: Car) =>
    (order.get(a.driver) ?? Infinity) - (order.get(b.driver) ?? Infinity) || a.driver - b.driver;
};

/* Tenths of a second (negative = laps down) as a gap */
const toGap = (tenths: number | null): Gap => {
  if (tenths === null) return null;
  return tenths < 0 ? { laps: -tenths } : { seconds: tenths / 10 };
};

/* To the car ahead: laps down as they are, else the difference between the two times */
const intervalOf = (gap: number | null, ahead: number | null): Gap => {
  if (gap === null || gap < 0) return toGap(gap);
  if (ahead === null || ahead < 0) return null;
  return { seconds: Math.max(gap - ahead, 0) / 10 };
};

/* Everything the tower and the top bar show at `time` (seconds from t0) */
export const towerAt = (timeline: DecodedTimeline, time: number): TowerView => {
  const cars = timeline.drivers.map(({ number }) => carAt(timeline, { driver: number, time }));
  const sorted = cars.toSorted(
    time >= timeline.chequered ? byClassification(timeline) : byPosition
  );
  const rows = sorted.map((car, index): TowerRow => {
    const gone = isGone(car);
    const ahead = sorted[index - 1];
    const leaderGap = index === 0 ? { seconds: 0 } : toGap(car.gap);
    return {
      driver: car.driver,
      position: index + 1,
      gap: gone ? null : leaderGap,
      interval: gone || index === 0 ? null : intervalOf(car.gap, ahead.gap),
      compound: car.compound,
      status: car.status
    };
  });
  return {
    rows,
    lap: lapAt(timeline, time),
    trackStatus: trackStatusAt(timeline, time),
    clock: Math.floor(time - timeline.lightsOut)
  };
};
