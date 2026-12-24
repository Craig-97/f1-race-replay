/*
 * Checks how long the build keeps its routes (TS-01): finished race pages, their tabs and the
 * replay for 30 days, the latest race hourly while it settles, the 404 page static. Reads
 * `.next/prerender-manifest.json`; the rules are in lifetimeRules.ts.
 *
 *   npm run build            (runs it as `postbuild`, locally and on Vercel)
 *   npx tsx scripts/checks/lifetimes.mts [path to another build's .next]
 *
 * CI doesn't build, so it runs only lifetimeRules.test.ts. Set SKIP_LIFETIME_CHECK=1 to skip it.
 */
import fs from 'node:fs';
import path from 'node:path';
import seasons from '../../src/data/seasons.json' with { type: 'json' };
import { checkLifetimes, PrerenderManifest, RaceEnd } from './lifetimeRules';

const NEXT = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../../.next'));

if (process.env.SKIP_LIFETIME_CHECK === '1') {
  console.log('Lifetime check skipped (SKIP_LIFETIME_CHECK=1)');
  process.exit(0);
}

const fail = (message: string) => {
  console.error(`  ✗ ${message}`);
  console.error(
    "A route is kept for the wrong time, or the build can't be read " +
      '(see scripts/checks/lifetimeRules.ts). SKIP_LIFETIME_CHECK=1 skips this check.'
  );
  process.exit(1);
};

let manifest: PrerenderManifest;
try {
  manifest = JSON.parse(
    fs.readFileSync(path.join(NEXT, 'prerender-manifest.json'), 'utf8')
  ) as PrerenderManifest;
  if (typeof manifest.routes !== 'object' || manifest.routes === null) throw new Error('no routes');
} catch (error) {
  console.log('Route lifetimes');
  fail(`Can't read ${path.join(NEXT, 'prerender-manifest.json')}: ${String(error)}`);
}

type CommittedRace = { slug: string | null; sessionKey: number; endsAt: string };
const committed = seasons as Partial<Record<string, CommittedRace[]>>;

const committedRace = (racePath: string) => {
  const [, , year, slug] = racePath.split('/');
  return committed[year]?.find(candidate => candidate.slug === slug);
};

// A race's own key, not that of the sprint inside it
const RACE_KEY = /(?<!sprint\\?":\{\\?")sessionKey\\?":(\d+)/g;

/*
 * The race page's session key: from the committed seasons, else the one session key its
 * prerendered HTML carries (the RSC payload holds the race); null when there isn't exactly one
 */
const findSessionKey = (racePath: string) => {
  const race = committedRace(racePath);
  if (race) return race.sessionKey;
  const html = path.join(NEXT, 'server/app', `${racePath}.html`);
  if (!fs.existsSync(html)) return null;
  const keys = new Set(
    [...fs.readFileSync(html, 'utf8').matchAll(RACE_KEY)].map(match => match[1])
  );
  return keys.size === 1 ? Number([...keys][0]) : null;
};

/*
 * The race's `date_end` from the committed seasons; else an estimate from its own built replay's
 * timeline (t0 plus its duration: the last finisher plus 10 s); else, or when those don't make a
 * time, unknown
 */
const findRaceEnd = (racePath: string, { replay }: { replay: string | null }): RaceEnd => {
  const race = committedRace(racePath);
  if (race) return { at: Date.parse(race.endsAt), estimate: false };
  if (!replay) return null;

  const body = path.join(NEXT, 'server/app', `${replay}.body`);
  if (!fs.existsSync(body)) return null;
  try {
    const timeline = JSON.parse(fs.readFileSync(body, 'utf8')) as {
      t0?: unknown;
      duration?: unknown;
    };
    const { t0, duration } = timeline;
    if (typeof t0 !== 'string' || typeof duration !== 'number' || !(duration > 0)) return null;
    const at = Date.parse(t0) + duration * 1000;
    return Number.isFinite(at) ? { at, estimate: true } : null;
  } catch {
    return null;
  }
};

// A malformed manifest (a route entry that isn't an object) fails with the skip hint too
let result: ReturnType<typeof checkLifetimes>;
try {
  result = checkLifetimes({
    manifest: manifest!,
    sessionKey: findSessionKey,
    end: findRaceEnd,
    now: Date.now()
  });
} catch (error) {
  console.log('Route lifetimes');
  fail(`Can't check ${path.join(NEXT, 'prerender-manifest.json')}: ${String(error)}`);
}
const { errors, warnings, notes } = result!;

console.log('Route lifetimes');
for (const note of notes) console.log(`  ✓ ${note}`);
for (const warning of warnings) console.warn(`  ! ${warning}`);
errors.slice(0, -1).forEach(error => console.error(`  ✗ ${error}`));
if (errors.length > 0) fail(errors.at(-1)!);
