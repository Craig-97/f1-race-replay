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

const manifest = JSON.parse(
  fs.readFileSync(path.join(NEXT, 'prerender-manifest.json'), 'utf8')
) as PrerenderManifest;

const committed = seasons as Partial<Record<string, { slug: string | null; endsAt: string }[]>>;

/*
 * The race's `date_end` from the committed seasons; else an estimate from its prerendered replay
 * timeline (t0 plus its duration: the last finisher plus 10 s); else unknown
 */
const findRaceEnd = (racePath: string): RaceEnd => {
  const [, , year, slug] = racePath.split('/');
  const race = committed[year]?.find(candidate => candidate.slug === slug);
  if (race) return { at: Date.parse(race.endsAt), estimate: false };

  const replays = Object.keys(manifest.routes).filter(
    route => manifest.routes[route].srcRoute === '/api/replays/[sessionKey]'
  );
  for (const replay of replays) {
    const body = path.join(NEXT, 'server/app', `${replay}.body`);
    if (!fs.existsSync(body)) continue;
    let timeline: { t0?: string; duration?: number };
    try {
      timeline = JSON.parse(fs.readFileSync(body, 'utf8')) as typeof timeline;
    } catch {
      continue;
    }
    if (timeline.t0 && timeline.duration) {
      return { at: Date.parse(timeline.t0) + timeline.duration * 1000, estimate: true };
    }
  }
  return null;
};

const { errors, warnings, notes } = checkLifetimes({ manifest, end: findRaceEnd, now: Date.now() });

console.log('Route lifetimes');
for (const note of notes) console.log(`  ✓ ${note}`);
for (const warning of warnings) console.warn(`  ! ${warning}`);
for (const error of errors) console.error(`  ✗ ${error}`);
if (errors.length > 0) {
  console.error(
    'A route is kept for the wrong time (see scripts/checks/lifetimeRules.ts). ' +
      'SKIP_LIFETIME_CHECK=1 skips this check.'
  );
  process.exit(1);
}
