import { decodeTimeline, DecodedTimeline, distanceAt, ReplayTimeline, towerAt } from '~/lib/replay';

/*
 * What must hold for any race's timeline, real or synthetic, second by second from lights out to
 * the flag. Returns what broke (empty when nothing did), at most a few lines per rule, so a test
 * shows where it went wrong. Runs on the synthetic race (`fixtureRace.test.ts`) and on a recorded
 * red-flagged one (`redFlagRace.test.ts`).
 */

// Progress is stored to the metre and decoded as floats: allow rounding, nothing more
const BACKWARDS_TOLERANCE_M = 0.5;
// The app's own rule for a lap start on the line, and the share of starts off it a replay rated
// 'good' may have (`ON_LINE_METRES` in driverProgress.ts, `MAX_ROUGH_LAP_START_SHARE` in
// quality.ts): location and timing are separate OpenF1 data, so a few starts miss
const ON_LINE_M = 50;
const MAX_OFF_LINE_SHARE = 0.05;
// OpenF1 reports places car by car, so two cars briefly share one; longer means bad data
const MAX_TIE_S = 10;
const MAX_LINES = 3;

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
 * Each lap from the second starts with the car at the line, a whole number of laps into its race
 * (lap 1 starts on the grid, up to ~200 m behind it): all but the few the app's quality rating
 * allows. A replay rated 'approximate' already says its positions are rough, so it's skipped.
 */
const lapStartsAtLine = (timeline: DecodedTimeline) => {
  if (timeline.positionQuality === 'approximate') return [];
  let starts = 0;
  const off: string[] = [];
  for (const [driver, lapStarts] of Object.entries(timeline.laps)) {
    const series = timeline.progress[Number(driver)];
    if (!series) continue;
    lapStarts.forEach((start, index) => {
      // Only while the car is still in the replay
      if (index === 0 || start > series.length - 1) return;
      starts++;
      const metres = distanceAt(series, start)! - index * timeline.track.length;
      if (Math.abs(metres) > ON_LINE_M) {
        off.push(`car ${driver} starts lap ${index + 1} ${metres.toFixed(0)} m from the line`);
      }
    });
  }
  return off.length > starts * MAX_OFF_LINE_SHARE ? off.slice(0, MAX_LINES) : [];
};

export const raceInvariantProblems = (timeline: ReplayTimeline | DecodedTimeline) => {
  const decoded = 'leaderLaps' in timeline ? timeline : decodeTimeline(timeline);
  const from = Math.ceil(decoded.lightsOut);
  const seconds = Array.from(
    { length: Math.max(0, Math.ceil(decoded.chequered) - from) },
    (_, index) => from + index
  );
  return [
    ...reportedPlaces(decoded, seconds).slice(0, MAX_LINES),
    ...noBackwards(decoded),
    ...lapStartsAtLine(decoded)
  ];
};
