import { Lap, LocationSample, SessionResult } from './inputs';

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
 * lap count, or (only while the race is recent, when OpenF1 may still be filling it in) without
 * fresh location data. Older races replay with whatever location data there is: gaps follow
 * the lap timing. Missing pit data never counts.
 */
export const findDataProblems = ({
  results,
  laps,
  positionRates,
  requireFreshLocation
}: {
  results: SessionResult[];
  laps: Lap[];
  positionRates: Record<number, number>;
  requireFreshLocation: boolean;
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
    if (requireFreshLocation && rate < MIN_POSITION_RATE) {
      problems.push(`${car}: ${rate.toFixed(1)} fresh positions a second`);
    }
  }
  return problems;
};
