import { Lap, LocationSample, SessionResult, Stint } from './inputs';

/*
 * OpenF1 sends ~3.7 distinct positions a second. Below this, a lap is too coarse to draw the
 * outline from, and a recent race's location data is taken as still arriving.
 */
export const MIN_POSITION_RATE = 2;

/*
 * Distinct positions a second within one lap. A stale position repeats until it jumps (2026
 * Hungary: 18 distinct points in an 82 s lap), which would draw the outline as a polygon.
 */
export const lapPositionRate = (
  samples: LocationSample[],
  lap: { startTime: number; duration: number }
) => {
  const end = lap.startTime + lap.duration * 1000;
  const inLap = samples.filter(sample => sample.time >= lap.startTime && sample.time <= end);
  const distinct = inLap.filter(
    (sample, index) =>
      index === 0 || sample.x !== inLap[index - 1].x || sample.y !== inLap[index - 1].y
  ).length;
  return distinct / lap.duration;
};

/* A race whose OpenF1 data isn't complete enough to replay (yet) */
export class NotReplayableError extends Error {
  readonly problems: string[];

  constructor(sessionKey: number, problems: string[]) {
    super(`Session ${sessionKey} can't be replayed: ${problems.join('; ')}`);
    this.name = 'NotReplayableError';
    this.problems = problems;
  }
}

/*
 * What stops a race being replayed: a car that took the flag without laps up to its classified
 * lap count, or (only while the race is settling, when OpenF1 may still be filling it in)
 * without fresh location data, or any car's stint without a tyre yet. Older races replay
 * with whatever data there is: gaps follow the lap timing, and a tyre OpenF1 never named shows
 * as unknown. Missing pit data never counts, and nor does missing weather (`getReplayTimeline`
 * rebuilds a settling race without it hourly instead, and `assembleTimeline` builds without
 * either when its request fails, kept for hours).
 */
export const findDataProblems = ({
  results,
  laps,
  stints,
  positionRates,
  settling
}: {
  results: SessionResult[];
  laps: Lap[];
  stints: Stint[];
  positionRates: Record<number, number>;
  settling: boolean;
}) => {
  const problems: string[] = [];
  const winner = results.find(result => result.position === 1);
  if (!winner) problems.push('no winner in the results');
  // Without a lap count (`laps: 0`) or any timed lap, the race length is unknown
  else if (!winner.laps && !laps.some(lap => lap.duration !== null)) {
    problems.push('no lap count and no timed laps');
  }

  for (const result of results.filter(r => !r.dnf && !r.dns)) {
    const car = `car ${result.driverNumber}`;
    const lastLap = Math.max(
      0,
      ...laps.filter(lap => lap.driverNumber === result.driverNumber).map(lap => lap.lapNumber)
    );
    if (lastLap < result.laps) problems.push(`${car}: laps up to ${lastLap} of ${result.laps}`);
    const rate = positionRates[result.driverNumber] ?? 0;
    if (settling && rate < MIN_POSITION_RATE) {
      problems.push(`${car}: ${rate.toFixed(1)} fresh positions a second`);
    }
  }
  // Any car's tyres, retirements included: the tower shows them all
  const unknownTyres = stints.filter(stint => stint.compound === 'unknown').length;
  if (settling && unknownTyres > 0) problems.push(`${unknownTyres} stints with no tyre yet`);
  return problems;
};
