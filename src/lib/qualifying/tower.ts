import {
  CarStatus,
  compoundOf,
  DecodedTimeline,
  lastAtOrBefore,
  QualifyingTimeline,
  TowerRow,
  TowerView,
  TrackStatus,
  trackStatusAt,
  withSharedView
} from '~/lib/replay';
import { partAt, qualifyingOf, timeLeft } from './clock';

type Result = QualifyingTimeline['results'][number];

const timeIn = (result: Result, part: number) => result[part + 1];
export const lastPartOf = (result: Result) => result[4];

/* A driver's best time in a part, and its place among the changes: who set it first */
interface Best {
  best: number | null;
  setAt: number;
}

const NO_TIME: Best = { best: null, setAt: Infinity };

/* Everyone's best in the part up to `time`; from the end of its last lap, the official times */
const bestsAt = (
  { parts, times, results }: QualifyingTimeline,
  { part, time }: { part: number; time: number }
) => {
  const { start, settled } = parts[part];
  if (time * 10 >= settled) {
    return new Map(
      results.map((result, index): [number, Best] => [
        result[0],
        { best: timeIn(result, part), setAt: index }
      ])
    );
  }
  const bests = new Map<number, Best>();
  times.forEach(([at, driver, best], index) => {
    if (at >= start && at <= time * 10) bests.set(driver, { best, setAt: index });
  });
  return bests;
};

/*
 * The order drivers without a time are in: how they finished the part before, or in the first the
 * order the timeline lists them in, which says nothing about the result
 */
const orderBefore = (
  { results }: QualifyingTimeline,
  { part, drivers }: { part: number; drivers: number[] }
) => {
  const listed = (result: Result) => drivers.indexOf(result[0]);
  const earlier = (result: Result) => (part === 0 ? 0 : (timeIn(result, part - 1) ?? Infinity));
  // Infinity - Infinity is NaN, which falls through to the next comparison
  return results
    .toSorted((a, b) => earlier(a) - earlier(b) || listed(a) - listed(b))
    .map(([driver]) => driver);
};

const statusAt = (
  timeline: DecodedTimeline,
  { driver, time }: { driver: number; time: number }
): CarStatus => {
  const { stopped } = qualifyingOf(timeline);
  if (stopped.some(([at, own]) => own === driver && at <= time * 10)) return 'out';
  // Neither seen on track nor timed: it took no part
  if (!timeline.progress[driver]?.length && !timeline.laps[driver]?.length) return 'garage';
  const inGarage = timeline.pits[driver]?.some(pit => pit.from <= time && time <= pit.to);
  return inGarage ? 'garage' : 'running';
};

/* The part's own chequered flag, then the red flags */
const flagAt = (timeline: DecodedTimeline, { part, time }: { part: number; time: number }) => {
  const { flag, chequered } = qualifyingOf(timeline).parts[part];
  const status: TrackStatus = trackStatusAt(timeline, time);
  return chequered && time * 10 >= flag && status === 'green' ? 'chequered' : status;
};

/* How many go through from a part to the next; 0 for the last */
export const goThrough = ({ results, parts }: QualifyingTimeline, part: number) =>
  part + 1 < parts.length ? results.filter(result => lastPartOf(result) > part).length : 0;

/*
 * The tower of a qualifying session at `time`: those in the part by their best time in it (the
 * first to set it ahead on a tie), then those with none, then the drivers knocked out before, in
 * the order of the result. Once the last part is over it is the result.
 */
export const qualifyingTowerAt = (timeline: DecodedTimeline, time: number): TowerView => {
  const qualifying = qualifyingOf(timeline);
  const { parts, results } = qualifying;
  const part = partAt(qualifying, time);
  const isSettled = time * 10 >= parts[part].settled;
  const isOver = isSettled && part === parts.length - 1;
  const bests = bestsAt(qualifying, { part, time });
  const bestOf = (driver: number) => bests.get(driver) ?? NO_TIME;
  const before = orderBefore(qualifying, {
    part,
    drivers: timeline.drivers.map(({ number }) => number)
  });

  const running = results
    .filter(result => lastPartOf(result) >= part)
    .map(([driver]) => ({ driver, ...bestOf(driver) }))
    .toSorted(
      (a, b) =>
        (a.best ?? Infinity) - (b.best ?? Infinity) ||
        (a.best === null ? 0 : a.setAt - b.setAt) ||
        before.indexOf(a.driver) - before.indexOf(b.driver)
    )
    .map(({ driver }) => driver);
  const knockedOut = [1, 0].flatMap(last =>
    results.filter(result => last < part && lastPartOf(result) === last).map(([driver]) => driver)
  );
  // A driver OpenF1 has no result for
  const unknown =
    before.length < timeline.drivers.length
      ? timeline.drivers.map(({ number }) => number).filter(driver => !before.includes(driver))
      : [];
  const order = [
    ...(isOver ? results.map(([driver]) => driver) : [...running, ...knockedOut]),
    ...unknown
  ];
  const fastest = bestOf(running[0]).best;

  const rows = order.map((driver, index): TowerRow => {
    const result = results.find(([own]) => own === driver);
    const last = result ? lastPartOf(result) : 0;
    const isIn = last >= part;
    const best = isIn || !result ? bestOf(driver).best : timeIn(result, last);
    const lap = lastAtOrBefore(timeline.laps[driver] ?? [], time) + 1;
    return {
      driver,
      position: index + 1,
      gap: isIn && best !== null && fastest !== null ? { seconds: (best - fastest) / 1000 } : null,
      interval: null,
      compound: compoundOf(timeline.stints[driver] ?? [], Math.max(lap, 1)),
      status: isIn ? statusAt(timeline, { driver, time }) : 'out',
      best,
      eliminated: last < part || (isSettled && last === part && part < parts.length - 1)
    };
  });

  return withSharedView(
    {
      rows,
      trackStatus: flagAt(timeline, { part, time }),
      part,
      left: timeLeft(parts[part], time)
    },
    { timeline, time }
  );
};
