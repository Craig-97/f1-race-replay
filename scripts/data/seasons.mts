/*
 * Writes src/data/seasons.json: the races of every finished season, so the app and its build
 * don't ask OpenF1 for seasons that can't change. A season is written when its year is before the
 * current UTC year and every race in it is cancelled or finished with a final result
 * (`seasonIsFinal`). It's built with the same four requests and `buildSeason` as `getSeason`.
 *
 *   npm run data:seasons
 *
 * Re-run it once a season is over (early January, a few days after its last race), and whenever
 * `buildSeason` or the `Race` shape changes. Until then the app reads that season from OpenF1.
 * OpenF1 calls go through src/lib/openf1, so they're throttled and retried like the app's.
 */
import fs from 'node:fs';
import path from 'node:path';
import { buildSeason } from '../../src/lib/data/buildSeason';
import {
  getDrivers,
  getMeetings,
  getSessionResults,
  getSessions
} from '../../src/lib/openf1/getters';
import { FIRST_SEASON } from '../../src/lib/season/constants';
import { seasonIsFinal } from '../../src/lib/season/status';
import { Race } from '../../src/lib/season/types';

const OUT_FILE = path.join(import.meta.dirname, '../../src/data/seasons.json');

const fetchSeason = async (year: number, now: number) => {
  const [sessions, meetings] = await Promise.all([
    getSessions({ year, sessionName: 'Race' }),
    getMeetings({ year })
  ]);
  const endedKeys = sessions
    .filter(session => !session.isCancelled && session.endTime <= now)
    .map(session => session.sessionKey);
  const [results, drivers] = await Promise.all([
    getSessionResults({ sessionKey: endedKeys, position: 1 }),
    getDrivers({ sessionKey: endedKeys })
  ]);
  return buildSeason({ year, sessions, meetings, results, drivers, now });
};

const started = performance.now();
const now = Date.now();
const years = Array.from(
  { length: new Date(now).getUTCFullYear() - FIRST_SEASON },
  (_, index) => FIRST_SEASON + index
);

const failures: string[] = [];
const built = await Promise.all(
  years.map(async year => {
    try {
      const races = await fetchSeason(year, now);
      if (!seasonIsFinal(races, now)) {
        console.warn(`  ${year}: not final yet, left out (the app reads it from OpenF1)`);
        return undefined;
      }
      console.log(`  ${year}: ${races.length} races`);
      return [String(year), races] as const;
    } catch (error) {
      console.warn(`  ${year}: failed (${(error as Error).message})`);
      failures.push(String(year));
      return undefined;
    }
  })
);

// A season that fails this time keeps what it had, so a bad run never empties the file
const previous = fs.existsSync(OUT_FILE)
  ? (JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')) as Record<string, Race[]>)
  : {};
const seasons = Object.fromEntries(
  Object.entries({
    ...previous,
    ...Object.fromEntries(built.filter(entry => entry !== undefined))
  }).toSorted(([a], [b]) => Number(a) - Number(b))
);
const json = `${JSON.stringify(seasons, null, 1)}
`;
fs.writeFileSync(OUT_FILE, json);

const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(
  `Wrote ${Object.keys(seasons).join(', ')} (${(json.length / 1024).toFixed(1)} KB) to ${path.relative(process.cwd(), OUT_FILE)} in ${seconds} s`
);
if (failures.length > 0) {
  console.error(`No new data for (kept any previous): ${failures.join(', ')}`);
  process.exitCode = 1;
}
