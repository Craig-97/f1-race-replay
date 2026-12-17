/*
 * Writes src/data/circuits.json: the outlines of each circuit (keyed by OpenF1 `circuit_key`) for
 * the season cards, race hero and replay loader. A circuit gets one outline per layout: every
 * season it was raced is drawn from that season's race (its fastest lap, using only that lap's
 * location samples for one driver), and a season starts a new entry only when its track differs
 * from the one before by more than `SAME_LAYOUT_MAX_METRES` (`layoutDistance`). Each entry holds
 * `from`, the first season it is drawn for.
 *
 *   npm run data:circuits
 *
 * Re-run it after each season, or when a new venue joins the calendar (until then its card shows
 * no outline). It asks OpenF1 for every finished race (two requests each), so it takes a few
 * minutes. OpenF1 calls go through src/lib/openf1, so they're throttled and retried like the app's.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getLaps, getLocation, getSessionResults, getSessions } from '../../src/lib/openf1/getters';
import { lapPositionRate, MIN_POSITION_RATE } from '../../src/lib/replay/completeness';
import { FIRST_SEASON } from '../../src/lib/season/constants';
import { raceStatus } from '../../src/lib/season/status';
import { CircuitLayout } from '../../src/lib/track/circuits';
import { layoutDistance, SAME_LAYOUT_MAX_METRES } from '../../src/lib/track/layout';
import { buildOutline, fastestLap, outlinePath } from '../../src/lib/track/outline';
import { Outline } from '../../src/lib/track/types';

const OUT_FILE = path.join(import.meta.dirname, '../../src/data/circuits.json');
// Enough for a crisp outline at hero size; cards are smaller still
const MAX_PATH_POINTS = 160;
// Location samples either side of the lap, so its start can be interpolated
const MARGIN_MS = 2000;

type Session = Awaited<ReturnType<typeof getSessions>>[number];
type SeasonRace = Session & { year: number };

/* Finished race sessions from 2023 to now, oldest first, with their season */
const finishedRaces = async (now: number): Promise<SeasonRace[]> => {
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

const outlineFor = async (session: Session): Promise<Outline> => {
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
  const rate = lapPositionRate(samples, lap);
  if (rate < MIN_POSITION_RATE) {
    throw new Error(`only ${rate.toFixed(1)} distinct positions a second in its fastest lap`);
  }
  const outline = buildOutline(samples, { ...lap, circuitKey: session.circuitKey });
  if (outline.length < 2500 || outline.length > 7500) {
    throw new Error(`implausible lap length ${outline.length} m`);
  }
  return outline;
};

const toLayout = (session: SeasonRace, outline: Outline): CircuitLayout => ({
  from: session.year,
  name: session.circuitShortName,
  path: outlinePath(outline.points, { maxPoints: MAX_PATH_POINTS, decimals: 0 }),
  viewBox: outline.viewBox,
  start: [Math.round(outline.points[0]), Math.round(outline.points[1])],
  startAngle: Math.round(outline.startAngle)
});

/*
 * A circuit's layouts, oldest first. Each season's outline is compared with the first outline of
 * the layout before it: a new layout starts where they differ, and otherwise the layout is drawn
 * from this newer race (the latest data, as the cards had before layouts were kept per season). A
 * season whose outline fails is skipped (the layout before covers it). Null when no season could
 * be drawn.
 */
const layoutsFor = async (sessions: SeasonRace[]) => {
  const label = `${sessions[0].circuitKey} ${sessions.at(-1)!.circuitShortName}`;
  const layouts: { layout: CircuitLayout; outline: Outline }[] = [];
  for (const session of sessions) {
    let outline: Outline;
    try {
      outline = await outlineFor(session);
    } catch (error) {
      const reason = (error as Error).message;
      console.warn(`  ${label} ${session.year}: session ${session.sessionKey} failed (${reason})`);
      continue;
    }
    const current = layouts.at(-1);
    const distance = current ? layoutDistance(current.outline, outline) : undefined;
    const changed = distance === undefined || distance > SAME_LAYOUT_MAX_METRES;
    const compared =
      distance === undefined ? 'first' : `${distance.toFixed(1)} m from ${current!.layout.from}`;
    const verdict = changed ? 'new layout' : 'same layout';
    console.log(
      `  ${label} ${session.year}: session ${session.sessionKey}, ${compared}, ${verdict}`
    );
    if (changed) layouts.push({ layout: toLayout(session, outline), outline });
    else current!.layout = { ...toLayout(session, outline), from: current!.layout.from };
  }
  return layouts.length > 0 ? layouts.map(({ layout }) => layout) : null;
};

const started = performance.now();
const races = await finishedRaces(Date.now());
const byCircuit = Map.groupBy(races, race => race.circuitKey);
console.log(`${races.length} finished races at ${byCircuit.size} circuits`);

const failures: string[] = [];
// One circuit at a time, its seasons in order: the throttle paces the requests anyway
const entries: [string, CircuitLayout[]][] = [];
for (const [circuitKey, sessions] of byCircuit) {
  const layouts = await layoutsFor(sessions);
  if (layouts) entries.push([String(circuitKey), layouts]);
  else failures.push(`${circuitKey} ${sessions.at(-1)!.circuitShortName}`);
}

// A circuit that fails this time keeps the layouts it had, so a bad run never empties the file
// (a file from before layouts were kept per season holds one outline per circuit: it covers all)
const previous = Object.fromEntries(
  Object.entries(
    fs.existsSync(OUT_FILE)
      ? (JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')) as Record<
          string,
          CircuitLayout[] | Omit<CircuitLayout, 'from'>
        >)
      : {}
  ).map(([key, value]) => [key, Array.isArray(value) ? value : [{ from: FIRST_SEASON, ...value }]])
);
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
