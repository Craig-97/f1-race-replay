/*
 * Writes src/data/circuits.json: the outlines of each circuit (keyed by OpenF1 `circuit_key`) for
 * the season cards, race hero and replay loader. A circuit gets one outline per layout: every
 * season it was raced is drawn from that season's race (its fastest lap, using only that lap's
 * location samples for one driver), and a season starts a new entry only when its track
 * differs from that layout's first season by more than `SAME_LAYOUT_MAX_METRES`
 * (`groupLayouts`). Each entry holds `from`, the first season it is drawn for, and is drawn from
 * its newest season that could be drawn.
 *
 * Only data that exists but can't be drawn (laps with none timed, sparse samples, an implausible
 * length) skips a season. An empty answer for data a finished race must have (no laps, no
 * location, no race sessions for a past season, no results for races that ended over a day ago)
 * is OpenF1 failing, like an error. A circuit that fails keeps the layouts it had, and so does one
 * whose new layouts would leave out a `from` the file already has (to merge layouts on purpose,
 * edit the file). Either way the run exits non-zero; a season with no data at all stops it before
 * anything is written.
 *
 *   npm run data:circuits
 *
 * Re-run it after each season, or when a new venue joins the calendar (until then its card shows
 * no outline). It asks OpenF1 for every finished race (two requests each), so it takes a few
 * minutes. OpenF1 calls go through src/lib/openf1, so they're throttled and retried like the app's.
 */
import fs from 'node:fs';
import path from 'node:path';
import { MissingDataError } from '../../src/lib/errors';
import { getLaps, getLocation, getSessionResults, getSessions } from '../../src/lib/openf1/getters';
import { lapPositionRate, MIN_POSITION_RATE } from '../../src/lib/replay/completeness';
import { FIRST_SEASON } from '../../src/lib/season/constants';
import { raceStatus, SETTLING_MS } from '../../src/lib/season/status';
import { CircuitLayout } from '../../src/lib/track/circuits';
import { groupLayouts } from '../../src/lib/track/layout';
import { buildOutline, fastestLap, outlinePath } from '../../src/lib/track/outline';
import { Outline } from '../../src/lib/track/types';

const OUT_FILE = path.join(import.meta.dirname, '../../src/data/circuits.json');
// Enough for a crisp outline at hero size; cards are smaller still
const MAX_PATH_POINTS = 160;
// Location samples either side of the lap, so its start can be interpolated
const MARGIN_MS = 2000;

type Session = Awaited<ReturnType<typeof getSessions>>[number];
type SeasonRace = Session & { year: number };

/*
 * Finished race sessions from 2023 to now, oldest first, with their season. Throws when OpenF1
 * answers with no race sessions for a past season, or no results while races ended over a day
 * ago: leaving a season out would drop it from every circuit.
 */
const finishedRaces = async (now: number): Promise<SeasonRace[]> => {
  const currentYear = new Date(now).getUTCFullYear();
  const years = Array.from(
    { length: currentYear - FIRST_SEASON + 1 },
    (_, index) => FIRST_SEASON + index
  );
  const seasons = await Promise.all(
    years.map(async year => {
      const sessions = await getSessions({ year, sessionName: 'Race' });
      // The current season may not be published yet (early January): a past one must have races
      if (sessions.length === 0 && year < currentYear) {
        throw new Error(`OpenF1 has no race sessions for ${year}`);
      }
      const ended = sessions.filter(session => !session.isCancelled && session.endTime <= now);
      const winners = await getSessionResults({
        sessionKey: ended.map(session => session.sessionKey),
        position: 1
      });
      if (winners.length === 0 && ended.some(session => session.endTime + SETTLING_MS <= now)) {
        throw new Error(`OpenF1 has no results for ${year}'s races`);
      }
      const withWinner = new Set(winners.map(result => result.sessionKey));
      return ended
        .filter(
          session =>
            raceStatus({ ...session, hasWinner: withWinner.has(session.sessionKey) }, now) ===
            'finished'
        )
        .map(session => ({ ...session, year }));
    })
  );
  return seasons.flat().toSorted((a, b) => a.endTime - b.endTime);
};

/*
 * The outline of a race's fastest lap. Throws MissingDataError when the data exists but can't be
 * drawn, and a plain Error when OpenF1 answers with nothing for data a finished race must have.
 */
const outlineFor = async (session: Session): Promise<Outline> => {
  const laps = await getLaps({ sessionKey: session.sessionKey });
  if (laps.length === 0) throw new Error(`OpenF1 has no laps for session ${session.sessionKey}`);
  const lap = fastestLap(laps);
  if (!lap) throw new MissingDataError('no timed lap');
  const samples = await getLocation({
    sessionKey: session.sessionKey,
    driverNumber: lap.driverNumber,
    time: {
      gte: new Date(lap.startTime - MARGIN_MS),
      lte: new Date(lap.startTime + lap.duration * 1000 + MARGIN_MS)
    }
  });
  if (samples.length === 0) {
    throw new Error(`OpenF1 has no location for session ${session.sessionKey}`);
  }
  const rate = lapPositionRate(samples, lap);
  if (rate < MIN_POSITION_RATE) {
    throw new MissingDataError(
      `only ${rate.toFixed(1)} distinct positions a second in its fastest lap`
    );
  }
  const outline = buildOutline(samples, { ...lap, circuitKey: session.circuitKey });
  if (outline.length < 2500 || outline.length > 7500) {
    throw new MissingDataError(`implausible lap length ${outline.length} m`);
  }
  return outline;
};

const toLayout = (session: SeasonRace, outline: Outline): Omit<CircuitLayout, 'from'> => ({
  name: session.circuitShortName,
  path: outlinePath(outline.points, { maxPoints: MAX_PATH_POINTS, decimals: 0 }),
  viewBox: outline.viewBox,
  start: [Math.round(outline.points[0]), Math.round(outline.points[1])],
  startAngle: Math.round(outline.startAngle)
});

/*
 * A circuit's layouts, oldest first (`groupLayouts`), or null when no season could be drawn. A
 * season whose data can't be drawn (MissingDataError: no timed lap, too few positions, an
 * implausible length) is skipped, and the layout before covers it. Anything else (OpenF1 failing,
 * a bug) throws, so the circuit keeps the layouts it had rather than losing a season's boundary.
 */
const layoutsFor = async (sessions: SeasonRace[]): Promise<CircuitLayout[] | null> => {
  const label = `${sessions[0].circuitKey} ${sessions.at(-1)!.circuitShortName}`;
  const seasons = [];
  for (const session of sessions) {
    try {
      const outline = await outlineFor(session);
      seasons.push({ year: session.year, outline, drawn: toLayout(session, outline) });
    } catch (error) {
      if (!(error instanceof MissingDataError)) throw error;
      console.warn(
        `  ${label} ${session.year}: session ${session.sessionKey} skipped (${error.message})`
      );
    }
  }
  const { layouts, comparisons } = groupLayouts(seasons);
  for (const { year, comparedWith, distance, changed } of comparisons) {
    const compared = distance === null ? 'first' : `${distance.toFixed(1)} m from ${comparedWith}`;
    console.log(`  ${label} ${year}: ${compared}, ${changed ? 'new layout' : 'same layout'}`);
  }
  return layouts.length > 0 ? layouts.map(({ from, drawn }) => ({ from, ...drawn })) : null;
};

const started = performance.now();
// A circuit that fails this time keeps the layouts it had, so a bad run never empties the file
const previous = fs.existsSync(OUT_FILE)
  ? (JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')) as Record<string, CircuitLayout[]>)
  : {};
const races = await finishedRaces(Date.now());
const byCircuit = Map.groupBy(races, race => race.circuitKey);
console.log(`${races.length} finished races at ${byCircuit.size} circuits`);

const failures: string[] = [];
// One circuit at a time, its seasons in order: the throttle paces the requests anyway
const entries: [string, CircuitLayout[]][] = [];
for (const [circuitKey, sessions] of byCircuit) {
  const label = `${circuitKey} ${sessions.at(-1)!.circuitShortName}`;
  try {
    const layouts = await layoutsFor(sessions);
    if (!layouts) throw new Error('no season could be drawn');
    // A layout start the file has must come back: losing one means a season went missing
    const starts = new Set(layouts.map(({ from }) => from));
    const lost = (previous[circuitKey] ?? []).filter(({ from }) => !starts.has(from));
    if (lost.length > 0) {
      throw new Error(`would drop the layout from ${lost.map(({ from }) => from).join(', ')}`);
    }
    entries.push([String(circuitKey), layouts]);
  } catch (error) {
    console.warn(`  ${label}: failed (${(error as Error).message})`);
    failures.push(label);
  }
}

const circuits = Object.fromEntries(
  Object.entries({ ...previous, ...Object.fromEntries(entries) }).toSorted(
    ([a], [b]) => Number(a) - Number(b)
  )
);
const json = `${JSON.stringify(circuits, null, 1)}
`;
fs.writeFileSync(OUT_FILE, json);

const seconds = ((performance.now() - started) / 1000).toFixed(1);
const where = path.relative(process.cwd(), OUT_FILE);
const layouts = Object.values(circuits).flat().length;
console.log(
  `Wrote ${Object.keys(circuits).length} circuits, ${layouts} layouts (${(json.length / 1024).toFixed(1)} KB) to ${where} in ${seconds} s`
);
if (failures.length > 0) {
  console.error(`No new outline for (kept any previous): ${failures.join(', ')}`);
  process.exitCode = 1;
}
