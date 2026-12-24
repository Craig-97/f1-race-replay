/*
 * What the build's route table must say about how long routes are kept (TS-01), checked against
 * `.next/prerender-manifest.json` by `lifetimes.mts` after every `npm run build`. Pure, so the
 * rules are unit-tested in CI, which doesn't build.
 */
import { cachedResultMayChange, resultMayChange } from '../../src/lib/season/status';

/* The `max` profile's revalidate: what a finished race's routes keep */
export const THIRTY_DAYS_S = 30 * 24 * 60 * 60;
const HOUR_S = 60 * 60;

/* The part of Next's prerender manifest the check reads */
export interface PrerenderManifest {
  routes: Record<string, { initialRevalidateSeconds: number | false; srcRoute: string | null }>;
}

/*
 * When the latest race ended (epoch ms): `date_end` from the committed seasons, or an estimate
 * from its built timeline (the last finisher plus 10 s), which comes before `date_end`
 */
export type RaceEnd = { at: number; estimate: boolean } | null;

interface Options {
  manifest: PrerenderManifest;
  /* The session key of the race a race page shows, or null when it can't be told */
  sessionKey: (racePath: string) => number | null;
  /*
   * The race's end, from `findRaceEnd` in lifetimes.mts. `replay` is its built replay route, when
   * the build has one for that race: only then may its timeline be read.
   */
  end: (racePath: string, { replay }: { replay: string | null }) => RaceEnd;
  /* Epoch ms */
  now: number;
}

const HOUR_MS = 60 * 60 * 1000;
// `date_end` is usually within an hour or two of the flag: an estimate only counts as final (or
// still settling) this far clear of the boundary
const ESTIMATE_MARGIN_MS = 6 * HOUR_MS;
// The build fills its pages before this check reads the clock, so near a boundary they may have
// seen the other side of it
const BUILD_MARGIN_MS = HOUR_MS;
// A build may read a remote cache entry filled before the race went final and kept for `hours`,
// which can be served stale for up to a day (the profile's expiry): final pages are only
// required to be long a day after they may be
const STALE_ENTRY_MARGIN_MS = 24 * HOUR_MS;

/* The race's pages that are always there (the other sessions depend on the weekend) */
const RACE_TABS = [
  'practice-1',
  'qualifying',
  'lap-chart',
  'tyres',
  'fastest-laps',
  'compare',
  'championship'
];

type Phase = 'final' | 'settling' | 'either';

/*
 * final: a day past `cachedResultMayChange` (4 days), when every route of the race is kept 30
 * days. settling: inside `resultMayChange` (3 days), when every one is hourly. In between, the
 * timeline has gone long but the race lookup may not have yet, or the build may have read a stale
 * entry, so either is right. The margins only ever widen "either": a legitimate build can't fail
 * on timing.
 */
const phaseOf = (end: RaceEnd, now: number): Phase => {
  if (!end) return 'either';
  const estimate = end.estimate ? ESTIMATE_MARGIN_MS : 0;
  const endsAt = new Date(end.at).toISOString();
  if (!cachedResultMayChange(endsAt, now - STALE_ENTRY_MARGIN_MS - BUILD_MARGIN_MS - estimate)) {
    return 'final';
  }
  if (resultMayChange(endsAt, now + BUILD_MARGIN_MS + estimate)) return 'settling';
  return 'either';
};

const describe = (seconds: number | false | undefined) => {
  if (seconds === undefined) return 'not prerendered';
  if (seconds === false) return 'static';
  return `${seconds} s`;
};

const fits = (seconds: number | false | undefined, phase: Phase) => {
  if (typeof seconds !== 'number') return false;
  const long = seconds === THIRTY_DAYS_S;
  const short = seconds > 0 && seconds <= HOUR_S;
  if (phase === 'final') return long;
  if (phase === 'settling') return short;
  return long || short;
};

const EXPECTED: Record<Phase, string> = {
  final: `${THIRTY_DAYS_S} s (30 days, the race is final)`,
  settling: `at most ${HOUR_S} s (the race is settling)`,
  either: `${THIRTY_DAYS_S} s or at most ${HOUR_S} s`
};

/*
 * The problems with the build's lifetimes: `errors` fail the build, `warnings` are printed.
 * - The 404 page is static: it loads no data (SV-03).
 * - The latest race (the race page prerendered by `generateStaticParams`): its page and replay
 *   page are 30 days once it's final (5 days after it ended) and hourly while it settles
 *   (SV-02, DC-01). So are its tabs and its replay route, but those only warn: OpenF1 data still
 *   missing (no standings, no timed laps, a weather request failing) keeps them hourly by design.
 */
export const checkLifetimes = ({ manifest, sessionKey, end, now }: Options) => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const notes: string[] = [];
  const { routes } = manifest;
  const lifetime = (path: string) => routes[path]?.initialRevalidateSeconds;

  const notFound = lifetime('/_not-found');
  if (notFound === false) notes.push('/_not-found: static');
  else errors.push(`/_not-found should be static, not ${describe(notFound)}`);

  const races = Object.keys(routes).filter(
    path => routes[path].srcRoute === '/races/[year]/[slug]'
  );
  if (races.length === 0) errors.push('No race page was prerendered: the latest race is missing');

  const replays = Object.keys(routes).filter(
    path => routes[path].srcRoute === '/api/replays/[sessionKey]'
  );
  const builtReplays = replays.filter(path => path !== '/api/replays/0');
  // Listed in place of the latest race's replay, beside any committed ones
  const latestUnbuilt = replays.includes('/api/replays/0');
  if (latestUnbuilt) {
    warnings.push("The latest race's replay wasn't built: /api/replays/0 is listed instead");
  }

  // The race layout lists the built race (fixed at its first fill), the replay page and route
  // the latest race (rechecked every minute while one is pending). A build that runs across a new
  // race counting as finished can list two different races (rare, and fixed by the next build), so
  // then nothing is checked strictly
  const replayPages = Object.keys(routes).filter(
    path => routes[path].srcRoute === '/races/[year]/[slug]/replay'
  );
  const pagesSwitched =
    races.some(race => !replayPages.includes(`${race}/replay`)) && replayPages.length > 0;
  if (pagesSwitched) {
    warnings.push(
      `The latest race changed during the build: race pages ${races.join(', ')}, ` +
        `replay pages ${replayPages.join(', ')}`
    );
  }

  for (const race of races) {
    const key = sessionKey(race);
    // The replay route for this race, if the build has one
    const replay =
      key === null ? null : (builtReplays.find(path => path === `/api/replays/${key}`) ?? null);
    const replaySwitched =
      key !== null && builtReplays.length > 0 && replay === null && !latestUnbuilt;
    if (replaySwitched) {
      warnings.push(
        `The latest race changed during the build: ${race} is session ${key}, ` +
          `the replay route ${builtReplays.join(', ')}`
      );
    }
    const switched = pagesSwitched || replaySwitched;
    // Another race's timeline can't date this one
    const raceEnd = switched ? null : end(race, { replay });
    const phase = phaseOf(raceEnd, now);
    if (!raceEnd && !switched) {
      // Without a key, Next may have changed how the page's HTML holds it
      const why = key === null ? "couldn't read its session key from its HTML, so " : '';
      warnings.push(`${race}: ${why}its end time is unknown, so either lifetime passes`);
    }
    const settling = phase === 'settling' && !switched;
    const checks = [
      { path: race, strict: !switched },
      { path: `${race}/replay`, strict: !switched },
      ...RACE_TABS.map(tab => ({ path: `${race}/${tab}`, strict: settling })),
      ...(replay ? [{ path: replay, strict: settling }] : [])
    ];
    for (const { path, strict } of checks) {
      const seconds = lifetime(path);
      // A committed replay is a file in the build, so its route is static. Only a final race is
      const committed = path === replay && seconds === false && phase !== 'settling';
      if (committed || fits(seconds, phase)) {
        notes.push(`${path}: ${describe(seconds)}`);
        continue;
      }
      const problem = `${path} is ${describe(seconds)}, expected ${EXPECTED[phase]}`;
      if (strict) errors.push(problem);
      else warnings.push(`${problem} (OpenF1 data may still be missing)`);
    }
  }
  return { errors, warnings, notes };
};
