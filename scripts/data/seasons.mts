/*
 * Writes src/data/seasons.json: the races of every finished season, so the app and its build
 * don't ask OpenF1 for seasons that can't change. A season is written once every race in it is
 * cancelled or finished with a final result (`seasonIsFinal`): the current one too, from 3 days
 * after its last race. It's built by `loadSeason`, as `getSeason` builds it.
 *
 *   npm run data:seasons
 *
 * The "Commit finished seasons" GitHub workflow runs it daily in December and January and opens a
 * pull request when the file changes. Run it by hand whenever `buildSeason` or the `Race` shape
 * changes. Until a season is in the file the app reads it from OpenF1.
 * OpenF1 calls go through src/lib/openf1, so they're throttled and retried like the app's.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadSeason } from '../../src/lib/data/loadSeason';
import { FIRST_SEASON } from '../../src/lib/season/constants';
import { seasonIsFinal } from '../../src/lib/season/status';
import { Race } from '../../src/lib/season/types';

const OUT_FILE = path.join(import.meta.dirname, '../../src/data/seasons.json');

const started = performance.now();
const now = Date.now();
const years = Array.from(
  { length: new Date(now).getUTCFullYear() - FIRST_SEASON + 1 },
  (_, index) => FIRST_SEASON + index
);

const failures: string[] = [];
const built = await Promise.all(
  years.map(async year => {
    try {
      const races = await loadSeason({ year, now });
      if (!seasonIsFinal(races, now)) {
        // Dropped even if the file had it, so the app reads it from OpenF1 again
        console.warn(`  ${year}: not final, left out (the app reads it from OpenF1)`);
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

// Only a season that fails this time keeps what it had, so a bad run never empties the file
const previous = fs.existsSync(OUT_FILE)
  ? (JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')) as Record<string, Race[]>)
  : {};
const kept = Object.entries(previous).filter(([year]) => failures.includes(year));
const seasons = Object.fromEntries(
  [...kept, ...built.filter(entry => entry !== undefined)].toSorted(
    ([a], [b]) => Number(a) - Number(b)
  )
);
const json = `${JSON.stringify(seasons, null, 1)}
`;
fs.writeFileSync(OUT_FILE, json);

const seconds = ((performance.now() - started) / 1000).toFixed(1);
const written = Object.keys(seasons).join(', ');
const where = path.relative(process.cwd(), OUT_FILE);
console.log(`Wrote ${written} (${(json.length / 1024).toFixed(1)} KB) to ${where} in ${seconds} s`);
if (failures.length > 0) {
  console.error(`No new data for (kept any previous): ${failures.join(', ')}`);
  process.exitCode = 1;
}
