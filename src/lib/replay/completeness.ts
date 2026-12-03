import { Lap, SessionResult } from './inputs';

/*
 * OpenF1 sends ~3.7 distinct positions a second. Below this, a lap is too coarse to draw the
 * outline from, and a recent race's location data is taken as still arriving.
 */
export const MIN_POSITION_RATE = 2;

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
  if (!results.some(result => result.position === 1)) problems.push('no winner in the results');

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
