/*
 * Writes src/data/circuits.json: one outline per circuit (keyed by OpenF1 `circuit_key`) for the
 * season cards and race hero. Each comes from the fastest lap of the most recent finished race
 * there, using only that lap's location samples for one driver.
 *
 *   npm run data:circuits
 *
 * Re-run it when a new venue joins the calendar; until then its card shows no outline.
 * OpenF1 calls go through src/lib/openf1, so they're throttled and retried like the app's.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getLaps, getLocation, getSessionResults, getSessions } from '../../src/lib/openf1/getters';
import { FIRST_SEASON } from '../../src/lib/season/constants';
import { raceStatus } from '../../src/lib/season/status';
import { buildOutline, fastestLap, outlinePath } from '../../src/lib/track/outline';
import { CircuitOutline } from '../../src/lib/track/types';

const OUT_FILE = path.join(import.meta.dirname, '../../src/data/circuits.json');
// Enough for a crisp outline at hero size; cards are smaller still
const MAX_PATH_POINTS = 160;
// Location samples either side of the lap, so its start can be interpolated
const MARGIN_MS = 2000;
// Races to try per circuit (newest first) when one has unusable location data
const ATTEMPTS = 3;
// OpenF1 sends ~3.7 positions a second; far fewer distinct ones means the car's position went
// stale and jumped (2026 Hungary: 18 distinct points in an 82 s lap), which draws a polygon
const MIN_POSITIONS_PER_SECOND = 2;

type Session = Awaited<ReturnType<typeof getSessions>>[number];

/* Finished race sessions from 2023 to now, newest first */
const finishedRaces = async (now: number) => {
  const years = Array.from(
    { length: new Date(now).getUTCFullYear() - FIRST_SEASON + 1 },
    (_, index) => FIRST_SEASON + index
  );
  const seasons = await Promise.all(
    years.map(async year => {
      const sessions = await getSessions({ year, sessionName: 'Race' });
      const ended = sessions.filter(session => !session.isCancelled && session.endTime <= now);
      const winners = await getSessionResults({
        sessionKey: ended.map(session => session.sessionKey),
        position: 1
      });
      const withWinner = new Set(winners.map(result => result.sessionKey));
      return ended.filter(
        session =>
          raceStatus({ ...session, hasWinner: withWinner.has(session.sessionKey) }, now) ===
          'finished'
      );
    })
  );
  return seasons.flat().toSorted((a, b) => b.endTime - a.endTime);
};

const outlineFor = async (session: Session): Promise<CircuitOutline> => {
  const lap = fastestLap(await getLaps({ sessionKey: session.sessionKey }));
  if (!lap) throw new Error('no timed lap');
  const samples = await getLocation({
    sessionKey: session.sessionKey,
    driverNumber: lap.driverNumber,
    time: {
      gte: new Date(lap.startTime - MARGIN_MS),
      lte: new Date(lap.startTime + lap.duration * 1000 + MARGIN_MS)
    }
  });
  const lapSamples = samples.filter(
    sample => sample.time >= lap.startTime && sample.time <= lap.startTime + lap.duration * 1000
  );
  const positions = lapSamples.filter(
    (sample, index) =>
      index === 0 || sample.x !== lapSamples[index - 1].x || sample.y !== lapSamples[index - 1].y
  ).length;
  if (positions < lap.duration * MIN_POSITIONS_PER_SECOND) {
    throw new Error(`only ${positions} distinct positions in a ${lap.duration} s lap`);
  }
  const outline = buildOutline(samples, { ...lap, circuitKey: session.circuitKey });
  if (outline.length < 2500 || outline.length > 7500) {
    throw new Error(`implausible lap length ${outline.length} m`);
  }
  return {
    name: session.circuitShortName,
    path: outlinePath(outline.points, { maxPoints: MAX_PATH_POINTS, decimals: 0 }),
    viewBox: outline.viewBox,
    start: [Math.round(outline.points[0]), Math.round(outline.points[1])],
    startAngle: Math.round(outline.startAngle)
  };
};

const started = performance.now();
const races = await finishedRaces(Date.now());
const byCircuit = Map.groupBy(races, race => race.circuitKey);
console.log(`${races.length} finished races at ${byCircuit.size} circuits`);

const failures: string[] = [];
const entries = await Promise.all(
  [...byCircuit].map(async ([circuitKey, sessions]) => {
    for (const session of sessions.slice(0, ATTEMPTS)) {
      try {
        const outline = await outlineFor(session);
        console.log(`  ${circuitKey} ${session.circuitShortName}: session ${session.sessionKey}`);
        return [circuitKey, outline] as const;
      } catch (error) {
        console.warn(
          `  ${circuitKey} ${session.circuitShortName}: session ${session.sessionKey} failed (${(error as Error).message})`
        );
      }
    }
    failures.push(`${circuitKey} ${sessions[0].circuitShortName}`);
    return undefined;
  })
);

// A circuit that fails this time keeps the outline it had, so a bad run never empties the file
const previous = fs.existsSync(OUT_FILE)
  ? (JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')) as Record<string, CircuitOutline>)
  : {};
const circuits = Object.fromEntries(
  Object.entries({
    ...previous,
    ...Object.fromEntries(entries.filter(entry => entry !== undefined))
  }).toSorted(([a], [b]) => Number(a) - Number(b))
);
const json = `${JSON.stringify(circuits, null, 1)}
`;
fs.writeFileSync(OUT_FILE, json);

const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(
  `Wrote ${Object.keys(circuits).length} circuits (${(json.length / 1024).toFixed(1)} KB) to ${path.relative(process.cwd(), OUT_FILE)} in ${seconds} s`
);
if (failures.length > 0) {
  console.error(`No new outline for (kept any previous one): ${failures.join(', ')}`);
  process.exitCode = 1;
}
