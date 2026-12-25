import { DecodedTimeline, StintSpan } from './decode';
import { lastAtOrBefore, lastTimedAtOrBefore } from './interpolate';
import { lapAt, TrackStatus, trackStatusAt } from './status';
import { investigatedAt, penaltyAt } from './stewards';
import { TyreCompound } from './types';

/* A time gap, or how many laps down */
export type Gap = { seconds: number } | { laps: number } | null;

/* `garage`: parked in it (qualifying only), so not on the map */
export type CarStatus = 'running' | 'pit' | 'garage' | 'out' | 'dsq';

export interface TowerRow {
  driver: number;
  /* Place in the tower, from 1 */
  position: number;
  /* To the leader; `{ seconds: 0 }` for the leader */
  gap: Gap;
  /* To the car ahead (OpenF1's interval); null for the leader and when unknown */
  interval: Gap;
  compound: TyreCompound;
  status: CarStatus;
  /* Laps on the tyre in use; null when unknown (a race only, as the rest down to `fastest`) */
  tyreAge?: number | null;
  /* Places gained (negative: lost) against the grid, from lights out; null without a place on it */
  places?: number | null;
  /* The penalty still to serve: "5s", "DT" (drive-through) or "SG" (stop-go) */
  penalty?: string | null;
  investigated?: boolean;
  /* The quickest lap completed so far is this car's */
  fastest?: boolean;
  /* Qualifying: the best time (ms) in the part, or the last one the driver ran */
  best?: number | null;
  /* Qualifying: knocked out */
  eliminated?: boolean;
}

/* What the tower, lap counter, status chip and race clock show at a moment of the replay */
export interface TowerView {
  rows: TowerRow[];
  lap: number;
  trackStatus: TrackStatus;
  /* Whole seconds since lights out; negative before it */
  clock: number;
  /* How many `sectorEvents` are at or before the moment: what the driver panel may show */
  sectorsShown: number;
  /* Index of the latest weather reading at or before the moment; -1 for none */
  weather: number;
  /* Qualifying: the part under way (0 to 2) and the whole seconds left on its clock */
  part?: number;
  left?: number;
}

/* What a kind of session shows; the rest of the view is the same for all of them */
type SessionView = Omit<TowerView, 'lap' | 'clock' | 'sectorsShown' | 'weather'>;

/* The parts of the view that don't depend on the kind of session, with those that do */
export const withSharedView = (
  own: SessionView,
  { timeline, time }: { timeline: DecodedTimeline; time: number }
): TowerView => ({
  ...own,
  lap: lapAt(timeline, time),
  clock: Math.floor(time - timeline.lightsOut),
  sectorsShown: lastTimedAtOrBefore(timeline.sectorEvents, time) + 1,
  weather: lastTimedAtOrBefore(timeline.weather, time)
});

interface Car {
  driver: number;
  position: number;
  /* When the car took its current position */
  since: number;
  /* Tenths; negative = laps down */
  gap: number | null;
  interval: number | null;
  compound: TyreCompound;
  tyreAge: number | null;
  status: CarStatus;
}

/* Retired or disqualified: no gap, bottom of the tower */
const isGone = (car: { status: CarStatus }) => car.status === 'out' || car.status === 'dsq';

const UNKNOWN_POSITION = { position: Infinity, since: Infinity };

/* The car's last reported position at `time`, or (`before`) its last report before it */
const positionOf = (
  timeline: DecodedTimeline,
  { driver, time, before = false }: { driver: number; time: number; before?: boolean }
) => {
  const events = timeline.positions[driver];
  let index = events ? lastAtOrBefore(events.times, time) : -1;
  while (before && index >= 0 && events.times[index] >= time) index--;
  if (index < 0) return UNKNOWN_POSITION;
  return { position: events.positions[index], since: events.times[index] };
};

/* The tyre for the car's current lap: the stint covering it, else the latest stint begun */
export const compoundOf = (stints: StintSpan[], lap: number): TyreCompound => {
  const covering = stints.find(stint => stint.firstLap <= lap && lap <= stint.lastLap);
  const begun = stints.findLast(stint => stint.firstLap <= lap);
  return (covering ?? begun ?? stints[0])?.compound ?? 'unknown';
};

/*
 * Laps on the tyre in use: its age when fitted plus the laps completed on it, as
 * `currentTyreAge` counts them for the driver panel. Null when unknown.
 */
const tyreAgeOf = (
  timeline: DecodedTimeline,
  { driver, time, lap }: { driver: number; time: number; lap: number }
) => {
  const stint = timeline.stints[driver]?.findLast(({ firstLap }) => firstLap <= lap);
  if (!stint || stint.tyreAgeAtStart === null) return null;
  // The last lap has no next one, so it is still the car's lap once it's over
  const end = timeline.driverLaps[driver]?.[lap - 1]?.sectorEnds[2] ?? Infinity;
  return stint.tyreAgeAtStart + lap - stint.firstLap + (end <= time ? 1 : 0);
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
    interval: timeline.intervals[driver]?.[gapIndex] ?? null,
    compound: compoundOf(timeline.stints[driver] ?? [], lap),
    tyreAge: tyreAgeOf(timeline, { driver, time, lap }),
    status: statusOf(timeline, { driver, time })
  };
};

// How far back a tie looks for an order before giving up (cars tied report by report)
const MAX_TIE_STEPS = 5;

/*
 * Two cars on the same reported place: one car's update has arrived and the other's not yet.
 * The order from before the later of their two reports stands, whichever car reported first, so
 * they swap once both have. Looks further back while they still tie.
 */
const tieBreak = (timeline: DecodedTimeline, { a, b }: { a: Car; b: Car }) => {
  let time = Math.max(a.since, b.since);
  for (let step = 0; step < MAX_TIE_STEPS && Number.isFinite(time); step++) {
    const earlierA = positionOf(timeline, { driver: a.driver, time, before: true });
    const earlierB = positionOf(timeline, { driver: b.driver, time, before: true });
    if (earlierA.position !== earlierB.position) return earlierA.position - earlierB.position;
    time = Math.max(earlierA.since, earlierB.since);
  }
  return a.driver - b.driver;
};

/* Running cars by their last reported position, ties as `tieBreak`; retired cars at the bottom */
const byPosition = (timeline: DecodedTimeline) => (a: Car, b: Car) =>
  Number(isGone(a)) - Number(isGone(b)) || a.position - b.position || tieBreak(timeline, { a, b });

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

/*
 * To the car ahead: OpenF1's interval. Where it has none, the difference between the two cars'
 * gaps to the leader when both are times and agree on the order; else unknown.
 */
const intervalOf = (car: Car, ahead: Car): Gap => {
  if (car.interval !== null) return toGap(car.interval);
  if (car.gap === null || ahead.gap === null || ahead.gap < 0) return null;
  return car.gap >= ahead.gap ? { seconds: (car.gap - ahead.gap) / 10 } : null;
};

/* Everything the tower and the top bar show at `time` (seconds from t0) */
export const towerAt = (timeline: DecodedTimeline, time: number): TowerView => {
  const cars = timeline.drivers.map(({ number }) => carAt(timeline, { driver: number, time }));
  const sorted = cars.toSorted(
    time >= timeline.chequered ? byClassification(timeline) : byPosition(timeline)
  );
  const shown = lastTimedAtOrBefore(timeline.sectorEvents, time);
  const fastest = shown < 0 ? null : timeline.bestLapDriver[shown];
  const rows = sorted.map((car, index): TowerRow => {
    const { driver } = car;
    const grid = positionOf(timeline, { driver, time: 0 }).position;
    // On the grid nobody has gained from a car that isn't starting yet
    const gained = time < timeline.lightsOut ? 0 : grid - (index + 1);
    const gone = isGone(car);
    const ahead = sorted[index - 1];
    const leaderGap = index === 0 ? { seconds: 0 } : toGap(car.gap);
    return {
      driver,
      position: index + 1,
      gap: gone ? null : leaderGap,
      interval: gone || index === 0 ? null : intervalOf(car, ahead),
      compound: car.compound,
      status: car.status,
      tyreAge: car.tyreAge,
      places: Number.isFinite(grid) ? gained : null,
      penalty: gone ? null : penaltyAt(timeline.penalties, { driver, time }),
      investigated: !gone && investigatedAt(timeline.investigations, { driver, time }),
      fastest: !gone && fastest === driver
    };
  });
  return withSharedView({ rows, trackStatus: trackStatusAt(timeline, time) }, { timeline, time });
};
