import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { MissingDataError } from '~/lib/errors';
import {
  currentOpenF1Fill,
  getIntervals,
  getOvertakes,
  getPitStops,
  getPositions,
  getRaceControl,
  getTeamRadio,
  getWeather,
  Lap,
  LocationSample,
  outsideRetryBudget
} from '~/lib/openf1';
import {
  buildReplayTimeline,
  driverProgress,
  findDataProblems,
  lapPositionRate,
  MIN_POSITION_RATE,
  NotReplayableError,
  positionQuality,
  ReplayTimeline,
  replayWindow,
  trackStatusPeriods
} from '~/lib/replay';
import { buildOutline } from '~/lib/track';
import { getRaceDrivers, getRaceLaps, getRaceResultRows, getRaceStints } from './raceData';
import { getRaceLocation } from './raceLocation';
import { rethrowFresh } from './rethrowFresh';

type TimedLap = Lap & { startTime: number; duration: number };

/* What a replay can be built without, when its request fails */
export type OptionalData = 'pit stops' | 'weather' | 'team radio' | 'overtakes';

/* Each driver's quickest lap that is timed and not a pit out-lap, quickest first */
export const bestLaps = (laps: Lap[]) => {
  const seen = new Set<number>();
  return laps
    .filter(
      (lap): lap is TimedLap => lap.startTime !== null && lap.duration !== null && !lap.isPitOutLap
    )
    .toSorted((a, b) => a.duration - b.duration)
    .filter(lap => !seen.has(lap.driverNumber) && seen.add(lap.driverNumber).size > 0);
};

/*
 * An optional request: null when it fails (OpenF1 503, rate limit, a changed schema), so the
 * replay can be built without it. It runs outside the fill's retry budget, so the required
 * requests' failures don't cost it its retries, nor its failures theirs. The error is logged: a
 * permanent one keeps every replay short-lived. Not when the fill had already ended (a required
 * request failed, or the deadline passed) and cancelled it: the build has failed, and says why.
 * An empty list is a real answer, not a failure.
 */
export const optional = async <T>(
  request: () => Promise<T>,
  { sessionKey, name }: { sessionKey: number; name: OptionalData }
): Promise<T | null> => {
  try {
    return await outsideRetryBudget(request);
  } catch (error) {
    unstable_rethrow(error);
    if (currentOpenF1Fill()?.signal.aborted) return null;
    console.warn(`Replay ${sessionKey}: ${name} left out of the build`, error);
    return null;
  }
};

/*
 * The outline from the quickest lap with fresh location data that it can be drawn from: a lap
 * OpenF1 timed implausibly short (too few samples) is skipped for the next. Throws
 * MissingDataError when no lap will do.
 */
export const outlineFrom = (
  candidates: TimedLap[],
  {
    samplesByDriver,
    circuitKey
  }: { samplesByDriver: Map<number, LocationSample[]>; circuitKey: number }
) => {
  let problem = new MissingDataError('no lap with fresh location data');
  for (const lap of candidates) {
    const samples = samplesByDriver.get(lap.driverNumber) ?? [];
    if (lapPositionRate(samples, lap) < MIN_POSITION_RATE) continue;
    try {
      return buildOutline(samples, { ...lap, circuitKey });
    } catch (error) {
      if (!(error instanceof MissingDataError)) throw error;
      problem = error;
    }
  }
  throw problem;
};

/*
 * Runs a step that throws MissingDataError (no timed laps, too few samples) and rethrows that as
 * NotReplayableError: it's the data, not OpenF1 failing, so the answer is kept like any other
 * race that can't be replayed. Anything else passes through.
 */
export const fromData = <T>(step: () => T, sessionKey: number): T => {
  try {
    return step();
  } catch (error) {
    if (!(error instanceof MissingDataError)) throw error;
    console.warn(`Replay ${sessionKey} not built: ${error.message}`);
    throw new NotReplayableError(sessionKey, [error.message]);
  }
};

/*
 * Fetches a race from OpenF1 (~16 requests: 3, then 8 more beside the location, 5 drivers at a time) and builds its
 * replay timeline. Drivers, laps, stints and results come through the shared cached getters
 * (`raceData`), so the race result and fastest laps reuse them. Throws NotReplayableError when
 * the data is incomplete or too thin to build from. Weather, pit stops, radio and
 * overtakes are optional: when their request fails the timeline is built without them and `missing` names what was left out,
 * so the caller keeps it only briefly.
 * Uncached: `getReplayTimeline` caches it.
 */
export const assembleTimeline = async ({
  sessionKey,
  sessionStart,
  circuitKey,
  gmtOffset,
  settling
}: {
  sessionKey: number;
  sessionStart: number;
  /* Turns the track to its broadcast map orientation */
  circuitKey: number;
  /* Radio clips are named by the circuit's local time */
  gmtOffset: string;
  /*
   * The race's result may still change (`resultMayChange`) and OpenF1 may still be filling it in:
   * reject cars with stale or missing location data, or a tyre not known yet. Also picks the
   * shared getters' entries (`final` is its opposite).
   */
  settling: boolean;
}): Promise<{ timeline: ReplayTimeline; missing: OptionalData[] }> => {
  // Nested cached reads fail with a new error, so the timeline entry isn't stored holding theirs
  // (`rethrowFresh`)
  const shared = { sessionKey, final: !settling };
  const fresh = (name: string) => (error: unknown) =>
    rethrowFresh(`Replay ${sessionKey}: ${name}`, error);
  // The location is the slow part (~5 s a request) and only needs the window and the drivers, so
  // it is asked for as soon as those are known, ahead of the other quick requests
  const [drivers, laps, raceControl] = await Promise.all([
    getRaceDrivers(shared).catch(fresh('drivers')),
    getRaceLaps(shared).catch(fresh('laps')),
    getRaceControl({ sessionKey })
  ]);
  // The window only needs the positions when no lap 1 has a start
  const hasLapOne = laps.some(lap => lap.lapNumber === 1 && lap.startTime !== null);
  const early = hasLapOne ? undefined : await getPositions({ sessionKey });
  const window = fromData(
    () => replayWindow({ laps, positions: early ?? [], raceControl, sessionStart }),
    sessionKey
  );
  const numbers = [...new Set(drivers.map(driver => driver.driverNumber))];

  const [
    location,
    positions,
    intervals,
    stints,
    pitStops,
    results,
    weatherRows,
    radioRows,
    overtakeRows
  ] = await Promise.all([
    // Every car's (~2.5 MB each, in a few requests), so the outline can come from the quickest
    // lap with fresh data whoever drove it. Only the replay's window: the formation lap and the
    // drive to the grid aren't needed
    getRaceLocation({ sessionKey, driverNumbers: numbers, from: window.t0, to: window.end }),
    early ?? getPositions({ sessionKey }),
    getIntervals({ sessionKey }),
    getRaceStints(shared).catch(fresh('stints')),
    optional(() => getPitStops({ sessionKey }), { sessionKey, name: 'pit stops' }),
    getRaceResultRows(shared).catch(fresh('results')),
    optional(() => getWeather({ sessionKey }), { sessionKey, name: 'weather' }),
    optional(() => getTeamRadio({ sessionKey }), { sessionKey, name: 'team radio' }),
    optional(() => getOvertakes({ sessionKey }), { sessionKey, name: 'overtakes' })
  ]);
  const pits = pitStops ?? [];
  const weather = weatherRows ?? [];
  const missing = [
    pitStops ? null : ('pit stops' as const),
    weatherRows ? null : ('weather' as const),
    radioRows ? null : ('team radio' as const),
    overtakeRows ? null : ('overtakes' as const)
  ].filter(name => name !== null);
  const redFlags = trackStatusPeriods(raceControl, window).periods.filter(p => p.kind === 'red');
  const lapsByDriver = Map.groupBy(laps, lap => lap.driverNumber);
  const resultsByDriver = new Map(results.map(result => [result.driverNumber, result]));

  const samplesByDriver = Map.groupBy(location, sample => sample.driverNumber);

  const outline = fromData(
    () => outlineFrom(bestLaps(laps), { samplesByDriver, circuitKey }),
    sessionKey
  );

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
    stints,
    positionRates: Object.fromEntries(perDriver.map(([n, { positionRate }]) => [n, positionRate])),
    settling
  });
  if (problems.length > 0) {
    console.warn(`Replay ${sessionKey} not built: ${problems.join('; ')}`);
    throw new NotReplayableError(sessionKey, problems);
  }

  const { frame: _frame, ...track } = outline;
  const timeline = buildReplayTimeline({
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
    weather,
    radio: radioRows ?? [],
    overtakes: overtakeRows ?? [],
    gmtOffset,
    progress: Object.fromEntries(perDriver.map(([n, { series }]) => [n, series])),
    positionQuality: positionQuality(perDriver.map(([, stats]) => stats)),
    staleLocation: perDriver
      .filter(([, { positionRate }]) => positionRate < MIN_POSITION_RATE)
      .map(([n]) => n)
  });
  return { timeline, missing };
};
