/*
 * Writes src/data/races: the replay timeline and results (classification, qualifying,
 * lap by lap, fastest laps, championship, and the weekend's practice and sprint qualifying) of each race in the last three finished seasons (`raceDataSeasons`), and the timeline and classification of
 * each sprint, and the timeline of each qualifying and sprint qualifying, so the app doesn't build them from OpenF1 on a visit. Also src/data/standings: the championships
 * round by round of every finished season. Files of any other race, or of an older timeline
 * version, are deleted: when a season ends it comes in and the oldest goes. Only what the app
 * itself would keep for good is written: a part OpenF1 has gaps in is left out, and the app asks
 * OpenF1 for it as before.
 *
 *   npm run data:races              only races with a missing file (safe to stop and rerun)
 *   npm run data:races -- 9839 ...  these session keys again, replacing what they have
 *
 * The "Commit finished seasons" GitHub workflow runs it after `data:seasons`. A race takes ~45 s
 * at OpenF1's 30 requests a minute. After changing how timelines or results are built without a
 * `REPLAY_VERSION` bump, delete the files to replace and run it. Built by the app's own data
 * layer, throttled like the app.
 */
import fs from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';
import { createThrottle } from '../../src/lib/openf1/throttle';
import { REPLAY_VERSION } from '../../src/lib/replay/types';
import { Race } from '../../src/lib/season/types';

const OUT_DIR = path.join(import.meta.dirname, '../../src/data/races');
const STANDINGS_DIR = path.join(import.meta.dirname, '../../src/data/standings');
const NEXT_CACHE = path.join(import.meta.dirname, 'nextCache.cjs');

const require = createRequire(import.meta.url);

// What Next's bundler would swap in: no cache here, and navigation's Server Component build
const REPLACED: Partial<Record<string, string>> = {
  'next/cache': NEXT_CACHE,
  'next/navigation': require.resolve('next/dist/client/components/navigation.react-server')
};
registerHooks({
  // Node's hook signature
  // eslint-disable-next-line @typescript-eslint/max-params
  resolve: (specifier, context, next) => {
    const file = REPLACED[specifier];
    if (!file) return next(specifier, context);
    return { url: pathToFileURL(file).href, format: 'commonjs', shortCircuit: true };
  }
});
const { lifetimes } = require(NEXT_CACHE) as { lifetimes: unknown[] };

/*
 * Without a cache, the results ask again for rows the timeline already loaded: those are answered
 * here. The app's OpenF1 limits move below that, so a repeat doesn't use up one of the 30 requests
 * a minute (`openf1Schedule` is the throttle the client shares, see src/lib/openf1/client.ts)
 */
const throttled = createThrottle({ concurrency: 3, minGap: 350, perMinute: 30 });
Object.assign(globalThis, { openf1Schedule: <T,>(task: () => Promise<T>) => task() });
const REQUEST_TIMEOUT_MS = 60_000;
const network = globalThis.fetch;
const seen = new Map<string, string>();
globalThis.fetch = async (input, init) => {
  const url = String(input);
  const known = seen.get(url);
  if (known !== undefined) return new Response(known);
  return throttled(async () => {
    // Its own timeout: the client's started before the wait for a slot
    const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const response = await network(url, { ...init, signal });
    const { status } = response;
    const body = await response.text();
    // Location is ~50 MB a race and only asked for once
    if (status === 200 && !url.includes('/location?')) seen.set(url, body);
    const retryAfter = response.headers.get('retry-after');
    return new Response(body, { status, headers: retryAfter ? { 'retry-after': retryAfter } : {} });
  });
};

const { getFastestLaps } = await import('../../src/lib/data/fastestLaps');
const { getLapHistory } = await import('../../src/lib/data/lapHistory');
const { getQualifying } = await import('../../src/lib/data/qualifying');
const { getRaceResult } = await import('../../src/lib/data/raceResult');
const { resultOptions } = await import('../../src/lib/data/resultOptions');
const { getRaceStandings } = await import('../../src/lib/data/raceStandings');
const { getReplayTimeline } = await import('../../src/lib/data/replay');
const { isQualifying, replaySessions, weekendRaces } = await import('../../src/lib/season');
const { getWeekendResults } = await import('../../src/lib/data/weekendResults');
const { fetchSeasonStats } = await import('../../src/lib/data/seasonStats');
const { finishedSeasons, getFinishedSeason, raceDataSeasons } =
  await import('../../src/lib/data/finishedSeasons');

/* What `load` resolves to if every lifetime it asked for is a final one, else undefined */
const final = async <T,>(load: () => Promise<T>): Promise<T | undefined> => {
  lifetimes.length = 0;
  const value = await load();
  return lifetimes.every(life => life === 'max' || life === 'days') ? value : undefined;
};

/* As `final`, but a failure is reported and leaves the part out */
const failures: string[] = [];
const part = async <T,>(label: string, load: () => Promise<T>) => {
  try {
    const value = await final(load);
    if (value === undefined) console.warn(`  ${label}: not final, left out`);
    return value;
  } catch (error) {
    console.warn(`  ${label}: failed (${(error as Error).message})`);
    failures.push(label);
    return undefined;
  }
};

const started = performance.now();
const asked = process.argv.slice(2).map(Number);
const kept = raceDataSeasons()
  .flatMap(year => getFinishedSeason(year)!.toReversed().flatMap(weekendRaces))
  .filter((race: Race) => race.status === 'finished');
/* Qualifying and sprint qualifying: a replay each, their results are with the race's */
const qualifyings = raceDataSeasons()
  .flatMap(year => getFinishedSeason(year)!.toReversed().flatMap(replaySessions))
  .filter(({ kind, race }) => isQualifying(kind) && race.status === 'finished')
  .map(({ race }) => race);
const sprints = new Set(
  raceDataSeasons().flatMap(year =>
    getFinishedSeason(year)!.flatMap(({ sprint }) => sprint?.sessionKey ?? [])
  )
);
const replayName = (sessionKey: number) => `${sessionKey}.v${REPLAY_VERSION}.br`;
const resultsName = (sessionKey: number) => `${sessionKey}.json`;
const weekendName = (sessionKey: number) => `${sessionKey}.weekend.json`;

fs.mkdirSync(OUT_DIR, { recursive: true });
const wanted = new Set([
  ...qualifyings.map(({ sessionKey }) => replayName(sessionKey)),
  ...kept.flatMap(({ sessionKey }) => [
    replayName(sessionKey),
    resultsName(sessionKey),
    ...(sprints.has(sessionKey) ? [] : [weekendName(sessionKey)])
  ])
]);
const dropped = fs.readdirSync(OUT_DIR).filter(file => !wanted.has(file));
dropped.forEach(file => fs.rmSync(path.join(OUT_DIR, file)));
if (dropped.length > 0)
  console.log(`  Dropped ${dropped.length} files of older seasons or versions`);

const isAsked = ({ sessionKey }: Race) => asked.length === 0 || asked.includes(sessionKey);
const races = kept.filter(isAsked);
let written = 0;

fs.mkdirSync(STANDINGS_DIR, { recursive: true });
for (const year of finishedSeasons()) {
  const file = path.join(STANDINGS_DIR, `${year}.json`);
  if (fs.existsSync(file)) continue;
  const stats = await part(`${year} standings`, () => fetchSeasonStats(year));
  if (!stats) continue;
  fs.writeFileSync(file, `${JSON.stringify(stats)}\n`);
  written++;
}

const labelOf = ({ year, name, sessionKey }: Race) => `${year} ${name} (${sessionKey})`;

const writeReplay = async (race: Race) => {
  const { sessionKey } = race;
  const label = labelOf(race);
  const replayFile = path.join(OUT_DIR, replayName(sessionKey));
  if (fs.existsSync(replayFile)) return;
  const replay = await part(`${label} replay`, async () => {
    const result = await getReplayTimeline(sessionKey);
    if (!result.ok && result.reason === 'failed') throw new Error('see above');
    return result;
  });
  if (replay?.ok) {
    const json = Buffer.from(JSON.stringify(replay.timeline));
    const params = {
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_LGWIN]: 22,
      [constants.BROTLI_PARAM_SIZE_HINT]: json.length
    };
    const packed = brotliCompressSync(json, { params });
    fs.writeFileSync(replayFile, packed);
    written++;
    const kb = (bytes: number) => Math.round(bytes / 1024);
    console.log(`  ${label}: replay ${kb(json.length)} KB, ${kb(packed.length)} KB brotli`);
  }
};

for (const race of races) {
  const { sessionKey, year } = race;
  const replayFile = path.join(OUT_DIR, replayName(sessionKey));
  const resultsFile = path.join(OUT_DIR, resultsName(sessionKey));
  const weekendFile = path.join(OUT_DIR, weekendName(sessionKey));
  // Removed first, or the data layer would answer from them (git has the old ones)
  if (asked.length > 0) {
    [replayFile, resultsFile, weekendFile].forEach(file => fs.rmSync(file, { force: true }));
  }
  const label = labelOf(race);
  seen.clear();

  await writeReplay(race);
  if (!fs.existsSync(resultsFile)) {
    const options = resultOptions(race);
    const classification = await part(`${label} classification`, () => getRaceResult(options));
    // A sprint's page shows only its classification
    const isSprint = sprints.has(sessionKey);
    const results = isSprint
      ? { classification }
      : {
          classification,
          qualifying: await part(`${label} qualifying`, () => getQualifying(options)),
          laps: await part(`${label} laps`, () => getLapHistory(options)),
          fastestLaps: await part(`${label} fastest laps`, () => getFastestLaps(options)),
          standings: await part(`${label} championship`, () =>
            getRaceStandings({ year, sessionKey })
          )
        };
    // Only gaps OpenF1 has itself are kept: a failed part is asked for again on the next run
    if (results.classification && !failures.some(failed => failed.startsWith(label))) {
      fs.writeFileSync(resultsFile, `${JSON.stringify(results)}\n`);
      written++;
    }
  }
  if (!sprints.has(sessionKey) && !fs.existsSync(weekendFile)) {
    const weekend = await part(`${label} weekend sessions`, () => getWeekendResults(race));
    if (weekend) {
      fs.writeFileSync(weekendFile, `${JSON.stringify(weekend)}\n`);
      written++;
    }
  }
}

const askedQualifyings = qualifyings.filter(isAsked);
for (const race of askedQualifyings) {
  if (asked.length > 0) {
    fs.rmSync(path.join(OUT_DIR, replayName(race.sessionKey)), { force: true });
  }
  seen.clear();
  await writeReplay(race);
}

const minutes = ((performance.now() - started) / 60_000).toFixed(1);
console.log(
  `${races.length} races and ${askedQualifyings.length} qualifying sessions of ${raceDataSeasons().join(', ')}: ${written} files written in ${minutes} min`
);
if (failures.length > 0) {
  console.error(`Failed (run it again): ${failures.join('; ')}`);
  process.exitCode = 1;
}
