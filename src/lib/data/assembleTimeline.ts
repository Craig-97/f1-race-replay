import 'server-only';
import {
  getDrivers,
  getIntervals,
  getLaps,
  getLocation,
  getPitStops,
  getPositions,
  getRaceControl,
  getSessionResults,
  getStints,
  Lap,
  LocationSample
} from '~/lib/openf1';
import {
  buildReplayTimeline,
  driverProgress,
  findDataProblems,
  MIN_POSITION_RATE,
  NotReplayableError,
  positionQuality,
  ReplayTimeline,
  replayWindow,
  trackStatusPeriods
} from '~/lib/replay';
import { buildOutline } from '~/lib/track';

// Drivers per location request: ~2.5 MB each, and far fewer requests against OpenF1's
// 30-a-minute limit than one per driver
const DRIVERS_PER_REQUEST = 5;

type TimedLap = Lap & { startTime: number; duration: number };

/* Each driver's quickest lap that is timed and not a pit out-lap, quickest first */
const bestLaps = (laps: Lap[]) => {
  const seen = new Set<number>();
  return laps
    .filter(
      (lap): lap is TimedLap => lap.startTime !== null && lap.duration !== null && !lap.isPitOutLap
    )
    .toSorted((a, b) => a.duration - b.duration)
    .filter(lap => !seen.has(lap.driverNumber) && seen.add(lap.driverNumber).size > 0);
};

/* Distinct positions a second within one lap */
const lapPositionRate = (samples: LocationSample[], lap: TimedLap) => {
  const inLap = samples.filter(
    s => s.time >= lap.startTime && s.time <= lap.startTime + lap.duration * 1000
  );
  const distinct = inLap.filter(
    (s, index) => index === 0 || s.x !== inLap[index - 1].x || s.y !== inLap[index - 1].y
  ).length;
  return distinct / lap.duration;
};

const chunk = <T>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size)
  );

/*
 * Fetches a race from OpenF1 (~13 requests) and builds its replay timeline. Throws
 * NotReplayableError when the data is incomplete. Uncached: `getReplayTimeline` caches it.
 */
export const assembleTimeline = async ({
  sessionKey,
  sessionStart,
  circuitKey,
  requireFreshLocation
}: {
  sessionKey: number;
  sessionStart: number;
  /* Turns the track to its broadcast map orientation */
  circuitKey: number;
  /* Reject cars with stale or missing location data (a recent race may still be filling in) */
  requireFreshLocation: boolean;
}): Promise<ReplayTimeline> => {
  const [drivers, laps, positions, intervals, stints, pits, raceControl, results] =
    await Promise.all([
      getDrivers({ sessionKey }),
      getLaps({ sessionKey }),
      getPositions({ sessionKey }),
      getIntervals({ sessionKey }),
      getStints({ sessionKey }),
      getPitStops({ sessionKey }),
      getRaceControl({ sessionKey }),
      getSessionResults({ sessionKey })
    ]);
  const window = replayWindow({ laps, positions, sessionStart });
  const redFlags = trackStatusPeriods(raceControl, window).periods.filter(p => p.kind === 'red');
  const lapsByDriver = Map.groupBy(laps, lap => lap.driverNumber);
  const resultsByDriver = new Map(results.map(result => [result.driverNumber, result]));

  // All location first (~2.5 MB a car, in a few requests), so the outline can come from the
  // quickest lap with fresh data whoever drove it
  const numbers = [...new Set(drivers.map(driver => driver.driverNumber))];
  const batches = await Promise.all(
    chunk(numbers, DRIVERS_PER_REQUEST).map(driverNumbers =>
      getLocation({
        sessionKey,
        driverNumber: driverNumbers,
        // Only the replay's window: the formation lap and the drive to the grid aren't needed
        time: { gte: new Date(window.t0), lte: new Date(window.end) }
      })
    )
  );
  const samplesByDriver = Map.groupBy(batches.flat(), sample => sample.driverNumber);

  const outlineLap = bestLaps(laps).find(
    lap => lapPositionRate(samplesByDriver.get(lap.driverNumber) ?? [], lap) >= MIN_POSITION_RATE
  );
  if (!outlineLap) throw new NotReplayableError(sessionKey, ['no lap with fresh location data']);
  const outline = buildOutline(samplesByDriver.get(outlineLap.driverNumber)!, {
    ...outlineLap,
    circuitKey
  });

  // Each car's raw samples are reduced to ~6,000 numbers, then let go
  const perDriver = numbers.map(driverNumber => {
    const samples = samplesByDriver.get(driverNumber) ?? [];
    samplesByDriver.delete(driverNumber);
    return [
      driverNumber,
      driverProgress({
        outline,
        samples,
        laps: lapsByDriver.get(driverNumber) ?? [],
        result: resultsByDriver.get(driverNumber),
        window,
        redFlags
      })
    ] as const;
  });

  const problems = findDataProblems({
    results,
    laps,
    positionRates: Object.fromEntries(perDriver.map(([n, { positionRate }]) => [n, positionRate])),
    requireFreshLocation
  });
  if (problems.length > 0) {
    console.warn(`Replay ${sessionKey} not built: ${problems.join('; ')}`);
    throw new NotReplayableError(sessionKey, problems);
  }

  const { frame: _frame, ...track } = outline;
  return buildReplayTimeline({
    sessionKey,
    window,
    track,
    drivers,
    laps,
    positions,
    intervals,
    stints,
    pits,
    raceControl,
    results,
    progress: Object.fromEntries(perDriver.map(([n, { series }]) => [n, series])),
    positionQuality: positionQuality(perDriver.map(([, stats]) => stats))
  });
};
