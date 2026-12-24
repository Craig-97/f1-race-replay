// @vitest-environment node
import { checkLifetimes, PrerenderManifest, RaceEnd, THIRTY_DAYS_S } from './lifetimeRules';

/*
 * The rules the build's lifetime check (`postbuild`) applies to the prerender manifest. CI
 * doesn't build, so these run there in its place; the check itself runs after `npm run build`.
 */
const HOUR = 3600;
const DAY_MS = 24 * 60 * 60 * 1000;
const RACE = '/races/2026/abu-dhabi';
const TABS = [
  'practice-1',
  'qualifying',
  'lap-chart',
  'tyres',
  'fastest-laps',
  'compare',
  'championship'
];
const ENDS_AT = Date.parse('2026-12-06T15:00:00Z');

/* A build's manifest: the latest race's routes at `lifetimes`, the 404 page static */
const manifestWith = (
  lifetimes: Partial<Record<string, number | false>> = {},
  { replay = '/api/replays/11436' } = {}
): PrerenderManifest => {
  const route = (
    srcRoute: string,
    { path, fallback }: { path: string; fallback: number | false }
  ) => ({
    srcRoute,
    initialRevalidateSeconds: path in lifetimes ? lifetimes[path]! : fallback
  });
  return {
    routes: {
      '/': route('/', { path: '/', fallback: HOUR }),
      '/_not-found': route('/_not-found', { path: '/_not-found', fallback: false }),
      '/races/2025': route('/races/[year]', { path: '/races/2025', fallback: 86400 }),
      [RACE]: route('/races/[year]/[slug]', { path: RACE, fallback: THIRTY_DAYS_S }),
      ...Object.fromEntries(
        TABS.map(tab => [
          `${RACE}/${tab}`,
          route(`/races/[year]/[slug]/${tab}`, {
            path: `${RACE}/${tab}`,
            fallback: THIRTY_DAYS_S
          })
        ])
      ),
      [`${RACE}/replay`]: route('/races/[year]/[slug]/replay', {
        path: `${RACE}/replay`,
        fallback: THIRTY_DAYS_S
      }),
      [replay]: route('/api/replays/[sessionKey]', { path: replay, fallback: THIRTY_DAYS_S })
    }
  };
};

const check = (
  manifest: PrerenderManifest,
  { daysAfter = 10, end = { at: ENDS_AT, estimate: false } as RaceEnd } = {}
) =>
  checkLifetimes({
    manifest,
    sessionKey: () => 11436,
    end: () => end,
    now: ENDS_AT + daysAfter * DAY_MS
  });

/* Every route of the race at one lifetime */
const raceAt = (seconds: number) =>
  manifestWith(
    Object.fromEntries(
      [RACE, ...TABS.map(tab => `${RACE}/${tab}`), `${RACE}/replay`, '/api/replays/11436'].map(
        path => [path, seconds]
      )
    )
  );

describe('the build lifetime check', () => {
  it('passes a final race kept 30 days and a static 404 page', () => {
    const { errors, warnings, notes } = check(manifestWith());

    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(notes).toContain(`${RACE}: ${THIRTY_DAYS_S} s`);
    expect(notes).toContain('/_not-found: static');
  });

  // SV-02: the layout awaited the hourly latest race
  it('passes a committed replay, whose route is static, but no static race page', () => {
    const committed = check(manifestWith({ '/api/replays/11436': false }));
    expect(committed).toMatchObject({ errors: [], warnings: [] });

    expect(check(manifestWith({ [RACE]: false })).errors.join()).toContain(`${RACE} is static`);
    const settling = check(manifestWith({ '/api/replays/11436': false }), { daysAfter: 1 });
    expect(settling.errors.join()).toContain('/api/replays/11436 is static');
  });

  it("warns that the latest race's replay wasn't built beside committed ones", () => {
    const manifest = manifestWith({}, { replay: '/api/replays/0' });
    manifest.routes['/api/replays/9839'] = {
      srcRoute: '/api/replays/[sessionKey]',
      initialRevalidateSeconds: false
    };
    const { errors, warnings } = check(manifest);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([expect.stringContaining("replay wasn't built")]);
  });

  it('fails a final race page that refreshes hourly', () => {
    const { errors } = check(manifestWith({ [RACE]: HOUR }));

    expect(errors).toEqual([
      `${RACE} is ${HOUR} s, expected ${THIRTY_DAYS_S} s (30 days, the race is final)`
    ]);
  });

  // SV-03: the season's not-found page loaded every season, capping its pages at a day
  it('fails a final replay page kept a day', () => {
    const { errors } = check(manifestWith({ [`${RACE}/replay`]: 86400 }));

    expect(errors).toEqual([expect.stringContaining(`${RACE}/replay is 86400 s`)]);
  });

  it('fails a 404 page with a lifetime: it loads data', () => {
    const { errors } = check(manifestWith({ '/_not-found': 86400 }));

    expect(errors).toEqual(['/_not-found should be static, not 86400 s']);
  });

  it('only warns about hourly tabs and replay route once final: OpenF1 data may be missing', () => {
    const { errors, warnings } = check(
      manifestWith({
        [`${RACE}/fastest-laps`]: HOUR,
        [`${RACE}/championship`]: HOUR,
        '/api/replays/11436': HOUR
      })
    );

    expect(errors).toEqual([]);
    expect(warnings).toHaveLength(3);
  });

  it('expects every route of a settling race to be hourly', () => {
    expect(check(raceAt(HOUR), { daysAfter: 1 }).errors).toEqual([]);

    const { errors } = check(manifestWith({ [RACE]: HOUR }), { daysAfter: 1 });
    // The race page is right; the other eight kept 30 days would serve a changed result late
    expect(errors).toHaveLength(9);
    expect(errors[0]).toContain('expected at most 3600 s (the race is settling)');
  });

  it('accepts either lifetime between 3 and 5 days, as the timeline goes long first', () => {
    const between = manifestWith({ [RACE]: HOUR, [`${RACE}/replay`]: HOUR });

    expect(check(between, { daysAfter: 3.5 }).errors).toEqual([]);
    expect(check(manifestWith(), { daysAfter: 3.5 }).errors).toEqual([]);
    expect(check(raceAt(86400), { daysAfter: 3.5 }).errors).toHaveLength(2);
  });

  // Final at 4 days, but a build may read an hourly entry filled before then for up to a day,
  // and the check's clock runs after the build's
  it('requires the race to be long from 5 days and an hour after it', () => {
    const hourly = raceAt(HOUR);

    expect(check(hourly, { daysAfter: 5 + 1 / 24 - 0.001 }).errors).toEqual([]);
    expect(check(hourly, { daysAfter: 5 + 1 / 24 }).errors).toHaveLength(2);
  });

  it('requires it to be hourly only until an hour before 3 days', () => {
    expect(check(manifestWith(), { daysAfter: 3 - 1 / 24 }).errors).toEqual([]);
    expect(check(manifestWith(), { daysAfter: 3 - 1 / 24 - 0.001 }).errors).toHaveLength(10);
  });

  it('allows an estimated end 6 hours more either way', () => {
    const estimate = { at: ENDS_AT, estimate: true };

    // `date_end` may come after the estimate, so the race may not be final yet
    expect(check(raceAt(HOUR), { daysAfter: 5.25, end: estimate }).errors).toEqual([]);
    expect(check(raceAt(HOUR), { daysAfter: 5.3, end: estimate }).errors).toHaveLength(2);
    // Nor still settling
    expect(check(manifestWith(), { daysAfter: 2.71, end: estimate }).errors).toEqual([]);
    expect(check(manifestWith(), { daysAfter: 2.7, end: estimate }).errors).toHaveLength(10);
  });

  it('accepts either lifetime, with a warning, when the race end is unknown', () => {
    const { errors, warnings } = check(raceAt(HOUR), { end: null });

    expect(errors).toEqual([]);
    expect(warnings).toEqual([`${RACE}: its end time is unknown, so either lifetime passes`]);
  });

  it("warns when the latest race's replay wasn't built", () => {
    const { errors, warnings } = check(manifestWith({}, { replay: '/api/replays/0' }));

    expect(errors).toEqual([]);
    expect(warnings).toEqual([
      "The latest race's replay wasn't built: /api/replays/0 is listed instead"
    ]);
  });

  it('fails a build that prerendered no race page', () => {
    const manifest = manifestWith();
    delete manifest.routes[RACE];

    expect(check(manifest).errors).toEqual([
      'No race page was prerendered: the latest race is missing'
    ]);
  });

  it("fails a final race whose replay page wasn't prerendered", () => {
    const manifest = manifestWith();
    delete manifest.routes[`${RACE}/replay`];

    expect(check(manifest).errors).toEqual([expect.stringContaining('replay is not prerendered')]);
  });

  it("only warns when the replay route is another race's", () => {
    // The race pages are the race before (final); the route already the new race, settling
    const manifest = manifestWith({ '/api/replays/11437': HOUR }, { replay: '/api/replays/11437' });
    const end = vi.fn(() => ({ at: ENDS_AT, estimate: true }));

    const { errors, warnings } = checkLifetimes({
      manifest,
      sessionKey: () => 11436,
      end,
      now: ENDS_AT + DAY_MS
    });

    expect(errors).toEqual([]);
    expect(warnings[0]).toBe(
      `The latest race changed during the build: ${RACE} is session 11436, ` +
        'the replay route /api/replays/11437'
    );
    // Its timeline would date the wrong race
    expect(end).not.toHaveBeenCalled();
  });

  it('reads the timeline only of the replay route for the race', () => {
    const end = vi.fn(() => ({ at: ENDS_AT, estimate: false }));

    checkLifetimes({ manifest: manifestWith(), sessionKey: () => 11436, end, now: ENDS_AT });
    checkLifetimes({ manifest: manifestWith(), sessionKey: () => null, end, now: ENDS_AT });

    expect(end.mock.calls).toEqual([
      [RACE, { replay: '/api/replays/11436' }],
      [RACE, { replay: null }]
    ]);
  });

  it('only warns when the latest race changed during the build', () => {
    // The race page lists the race before; the replay pages already list the new one
    const manifest = manifestWith({ [RACE]: HOUR });
    const next = '/races/2027/australian';
    manifest.routes[`${next}/replay`] = manifest.routes[`${RACE}/replay`];
    delete manifest.routes[`${RACE}/replay`];

    const { errors, warnings } = check(manifest);

    expect(errors).toEqual([]);
    expect(warnings[0]).toBe(
      `The latest race changed during the build: race pages ${RACE}, replay pages ${next}/replay`
    );
  });
});
