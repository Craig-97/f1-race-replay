import 'server-only';
import { getRaceControl, getTeamRadio, getWeather } from '~/lib/openf1';
import {
  buildQualifyingTimeline,
  carPositions,
  carPositionStats,
  qualifyingParts,
  qualifyingWindow
} from '~/lib/qualifying/build';
import {
  findDataProblems,
  lapPositionRate,
  NotReplayableError,
  positionQuality,
  ReplayTimeline
} from '~/lib/replay';
import { bestLaps, fromData, optional, OptionalData, outlineFrom } from './assembleTimeline';
import { buildQualifying } from './buildQualifying';
import { getRaceDrivers, getRaceLaps, getRaceResultRows, getRaceStints } from './raceData';
import { getRaceLocation } from './raceLocation';
import { rethrowFresh } from './rethrowFresh';

const PARTS = 3;

interface Options {
  sessionKey: number;
  sprint: boolean;
  year: number;
  circuitKey: number;
  gmtOffset: string;
  /* As for `assembleTimeline` */
  settling: boolean;
}

/*
 * Fetches a qualifying session from OpenF1 (~12 requests) and builds its replay timeline, as
 * `assembleTimeline` does for a race: the same shared getters, outline and rules for incomplete
 * data. Weather and team radio are optional.
 */
export const assembleQualifying = async ({
  sessionKey,
  sprint,
  year,
  circuitKey,
  gmtOffset,
  settling
}: Options): Promise<{ timeline: ReplayTimeline; missing: OptionalData[] }> => {
  const shared = { sessionKey, final: !settling };
  const fresh = (name: string) => (error: unknown) =>
    rethrowFresh(`Replay ${sessionKey}: ${name}`, error);
  const [drivers, laps, raceControl] = await Promise.all([
    getRaceDrivers(shared).catch(fresh('drivers')),
    getRaceLaps(shared).catch(fresh('laps')),
    getRaceControl({ sessionKey })
  ]);
  const parts = qualifyingParts(raceControl, { sprint, year });
  const window = fromData(() => qualifyingWindow(parts, laps), sessionKey);
  // With one missing, Q2 would play as Q1. Every session since 2023 has all three
  if (parts.length !== PARTS) {
    const problems = [`race control has ${parts.length} of ${PARTS} parts`];
    console.warn(`Replay ${sessionKey} not built: ${problems.join('; ')}`);
    throw new NotReplayableError(sessionKey, problems);
  }
  const numbers = [...new Set(drivers.map(driver => driver.driverNumber))];

  const [location, stints, resultRows, weather, radio] = await Promise.all([
    getRaceLocation({ sessionKey, driverNumbers: numbers, from: window.t0, to: window.end }),
    getRaceStints(shared).catch(fresh('stints')),
    getRaceResultRows(shared).catch(fresh('results')),
    optional(() => getWeather({ sessionKey }), { sessionKey, name: 'weather' }),
    optional(() => getTeamRadio({ sessionKey }), { sessionKey, name: 'team radio' })
  ]);
  const missing = [
    weather ? null : ('weather' as const),
    radio ? null : ('team radio' as const)
  ].filter(name => name !== null);

  const samplesByDriver = Map.groupBy(location, sample => sample.driverNumber);
  const lapsByDriver = Map.groupBy(laps, lap => lap.driverNumber);
  const quickest = bestLaps(laps);
  const outline = fromData(
    () => outlineFrom(quickest, { samplesByDriver, circuitKey }),
    sessionKey
  );

  const { t0, end } = window;
  const perDriver = numbers.map(driverNumber => {
    const samples = samplesByDriver.get(driverNumber) ?? [];
    samplesByDriver.delete(driverNumber);
    const own = lapsByDriver.get(driverNumber) ?? [];
    const series = carPositions(samples, { outline, t0, end });
    // Over their best lap: most of the session is spent parked in the garage. A driver without one
    // says nothing about the data
    const best = quickest.find(lap => lap.driverNumber === driverNumber);
    return {
      driverNumber,
      series,
      stats: carPositionStats(series, { samples, laps: own, length: outline.length, t0 }),
      positionRate: best ? lapPositionRate(samples, best) : Infinity
    };
  });

  const problems = findDataProblems({
    // The lap counts are of all laps, in and out of the pits, and don't always match the laps
    results: resultRows.map(row => ({ ...row, laps: 0 })),
    laps,
    stints,
    positionRates: Object.fromEntries(perDriver.map(own => [own.driverNumber, own.positionRate])),
    settling
  });
  if (problems.length > 0) {
    console.warn(`Replay ${sessionKey} not built: ${problems.join('; ')}`);
    throw new NotReplayableError(sessionKey, problems);
  }

  const { frame: _frame, ...track } = outline;
  const timeline = buildQualifyingTimeline({
    sessionKey,
    sprint,
    parts,
    window,
    track,
    drivers,
    laps,
    stints,
    raceControl,
    weather: weather ?? [],
    radio: radio ?? [],
    gmtOffset,
    results: buildQualifying({ results: resultRows, drivers, year }),
    progress: Object.fromEntries(perDriver.map(own => [own.driverNumber, own.series])),
    positionQuality: positionQuality(perDriver.map(({ stats }) => stats))
  });
  return { timeline, missing };
};
