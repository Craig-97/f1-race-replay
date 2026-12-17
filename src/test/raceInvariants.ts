import { decodeTimeline, DecodedTimeline, distanceAt, ReplayTimeline, towerAt } from '~/lib/replay';

/*
 * What must hold for any race's timeline, real or synthetic, second by second from lights out to
 * the flag. Returns what broke (empty when nothing did), at most a few lines per rule, so a test
 * shows where it went wrong. Run it on a recorded race to check it with real data (DC-04 asks
 * for a red-flagged one).
 */

// Progress is stored to the metre and decoded as floats: allow rounding, nothing more
const BACKWARDS_TOLERANCE_M = 0.5;
// A lap's start (from the timing) and the car's distance (from location) are built from
// different OpenF1 data, and the series is once a second: at 80 m/s a car covers 80 m in it
const LAP_START_TOLERANCE_M = 40;
// OpenF1 reports places car by car, so two cars briefly share one; longer means bad data
const MAX_TIE_S = 10;
const MAX_LINES = 3;

/* Each running car shows in the tower at a different place, 1 to n */
const towerPlaces = (timeline: DecodedTimeline, seconds: number[]) =>
  seconds.flatMap(time => {
    const places = towerAt(timeline, time).rows.map(row => row.position);
    const expected = places.map((_, index) => index + 1);
    return places.toSorted((a, b) => a - b).join() === expected.join()
      ? []
      : [`tower places at ${time} s are ${places.join(', ')}`];
  });

/* The place OpenF1 last reported for the car at `time`, if any */
const reportedAt = (
  timeline: DecodedTimeline,
  { driver, time }: { driver: number; time: number }
) => {
  const events = timeline.positions[driver];
  const index = events ? events.times.findLastIndex(at => at <= time) : -1;
  return index < 0 ? undefined : events.positions[index];
};

/* No two running cars report the same place for longer than OpenF1's car-by-car updates take */
const reportedPlaces = (timeline: DecodedTimeline, seconds: number[]) => {
  const tiedSince = new Map<string, number>();
  const problems: string[] = [];
  for (const time of seconds) {
    const running = towerAt(timeline, time)
      .rows.filter(row => row.status !== 'out' && row.status !== 'dsq')
      .map(row => row.driver);
    const byPlace = Map.groupBy(running, driver => reportedAt(timeline, { driver, time }));
    const tied = new Set<string>();
    for (const [place, cars] of byPlace) {
      if (place === undefined || cars.length < 2) continue;
      const key = `${place}:${cars.toSorted((a, b) => a - b).join('/')}`;
      tied.add(key);
      const since = tiedSince.get(key) ?? time;
      tiedSince.set(key, since);
      if (time - since === MAX_TIE_S + 1) {
        problems.push(
          `cars ${cars.join(', ')} report P${place} from ${since} s for over ${MAX_TIE_S} s`
        );
      }
    }
    for (const key of tiedSince.keys()) if (!tied.has(key)) tiedSince.delete(key);
  }
  return problems;
};

/* A car's distance never goes down, through safety cars, red flags and retirements alike */
const noBackwards = (timeline: DecodedTimeline) =>
  Object.entries(timeline.progress).flatMap(([driver, series]) => {
    const problems: string[] = [];
    for (let second = 1; second < series.length; second++) {
      const drop = series[second - 1] - series[second];
      if (drop > BACKWARDS_TOLERANCE_M) {
        problems.push(`car ${driver} goes back ${drop.toFixed(1)} m at ${second} s`);
      }
    }
    return problems.slice(0, MAX_LINES);
  });

/*
 * Each lap from the second starts with the car at the line: a whole number of laps into its race.
 * Lap 1 starts on the grid, up to ~200 m behind it.
 */
const lapStartsAtLine = (timeline: DecodedTimeline) =>
  Object.entries(timeline.laps).flatMap(([driver, starts]) => {
    const series = timeline.progress[Number(driver)];
    if (!series) return [];
    return starts
      .flatMap((start, index) => {
        // Only while the car is still in the replay
        if (index === 0 || start > series.length - 1) return [];
        const off = distanceAt(series, start)! - index * timeline.track.length;
        return Math.abs(off) > LAP_START_TOLERANCE_M
          ? [`car ${driver} starts lap ${index + 1} ${off.toFixed(0)} m from the line`]
          : [];
      })
      .slice(0, MAX_LINES);
  });

export const raceInvariantProblems = (timeline: ReplayTimeline | DecodedTimeline) => {
  const decoded = 'leaderLaps' in timeline ? timeline : decodeTimeline(timeline);
  const from = Math.ceil(decoded.lightsOut);
  const seconds = Array.from(
    { length: Math.max(0, Math.ceil(decoded.chequered) - from) },
    (_, index) => from + index
  );
  return [
    ...towerPlaces(decoded, seconds).slice(0, MAX_LINES),
    ...reportedPlaces(decoded, seconds).slice(0, MAX_LINES),
    ...noBackwards(decoded),
    ...lapStartsAtLine(decoded)
  ];
};
