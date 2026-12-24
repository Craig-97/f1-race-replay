// @vitest-environment node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/*
 * The lifetime check's CLI (`lifetimes.mts`) over hand-made builds: where it finds the latest
 * race's end (the committed seasons, else the built replay's timeline body) and its exit code.
 */
const SCRIPT = path.join(import.meta.dirname, 'lifetimes.mts');
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR = 3600;
const THIRTY_DAYS = 30 * 24 * HOUR;

let dir: string;

const route = (srcRoute: string, initialRevalidateSeconds: number | false) => ({
  srcRoute,
  initialRevalidateSeconds
});

const TABS = [
  'practice-1',
  'qualifying',
  'lap-chart',
  'tyres',
  'fastest-laps',
  'compare',
  'championship'
];

/* A build whose latest race is `race`, every route of it at `seconds`, replay key `key` */
const writeBuild = ({
  race,
  seconds,
  key,
  body,
  pageKey = key
}: {
  race: string;
  seconds: number;
  key: string;
  body?: object;
  /* The session key the race page's HTML carries: another race's when the build switched */
  pageKey?: string;
}) => {
  const routes = {
    '/_not-found': route('/_not-found', false),
    [race]: route('/races/[year]/[slug]', seconds),
    ...Object.fromEntries(
      TABS.map(tab => [`${race}/${tab}`, route(`/races/[year]/[slug]/${tab}`, seconds)])
    ),
    [`${race}/replay`]: route('/races/[year]/[slug]/replay', seconds),
    [`/api/replays/${key}`]: route('/api/replays/[sessionKey]', seconds)
  };
  fs.writeFileSync(path.join(dir, 'prerender-manifest.json'), JSON.stringify({ routes }));
  // The race page's HTML, its RSC payload escaped inside a script as Next writes it
  const html = path.join(dir, 'server/app', `${race}.html`);
  fs.mkdirSync(path.dirname(html), { recursive: true });
  fs.writeFileSync(
    html,
    `<script>self.__next_f.push([1,"{\\"race\\":{\\"sessionKey\\":${pageKey}}}"])</script>`
  );
  if (body) {
    const replays = path.join(dir, 'server/app/api/replays');
    fs.mkdirSync(replays, { recursive: true });
    fs.writeFileSync(path.join(replays, `${key}.body`), JSON.stringify(body));
  }
};

/* A timeline body for a race that ended `days` ago */
const endedDaysAgo = (days: number) => ({
  t0: new Date(Date.now() - days * DAY_MS - 5400 * 1000).toISOString(),
  duration: 5400
});

const run = (env: Record<string, string> = {}) => {
  const result = spawnSync(process.execPath, ['--import', 'tsx', SCRIPT, dir], {
    encoding: 'utf8',
    env: { ...process.env, SKIP_LIFETIME_CHECK: '', ...env }
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
};

describe('the lifetime check CLI', () => {
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifetimes-'));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('fails a committed final race kept hourly', () => {
    // Abu Dhabi 2025 is in src/data/seasons.json, long final
    writeBuild({ race: '/races/2025/abu-dhabi', seconds: HOUR, key: '9839' });

    const { status, output } = run();

    expect(status).toBe(1);
    expect(output).toContain('/races/2025/abu-dhabi is 3600 s, expected 2592000 s');
  });

  it('passes a committed final race kept 30 days', () => {
    writeBuild({ race: '/races/2025/abu-dhabi', seconds: THIRTY_DAYS, key: '9839' });

    expect(run().status).toBe(0);
  });

  it("estimates an uncommitted season's race end from its timeline body", () => {
    const race = '/races/2099/nowhere';
    writeBuild({ race, seconds: HOUR, key: '99999', body: endedDaysAgo(10) });
    expect(run().status).toBe(1);

    writeBuild({ race, seconds: THIRTY_DAYS, key: '99999', body: endedDaysAgo(1) });
    const settling = run();
    expect(settling.status).toBe(1);
    expect(settling.output).toContain('the race is settling');

    writeBuild({ race, seconds: HOUR, key: '99999', body: endedDaysAgo(1) });
    expect(run().status).toBe(0);
  });

  it('warns, and passes, when an uncommitted race has only /api/replays/0', () => {
    writeBuild({
      race: '/races/2099/nowhere',
      seconds: HOUR,
      key: '0',
      body: { reason: 'not-found', message: 'No race with this session key.' }
    });

    const { status, output } = run();

    expect(status).toBe(0);
    expect(output).toContain('/api/replays/0 is listed instead');
    expect(output).toContain('its end time is unknown');
  });

  // The race layout reads the built race, the replay route the latest race: a build across a new
  // race counting as finished can list two races, and one's timeline mustn't date the other
  it("doesn't date a race by another race's replay, and only warns", () => {
    const race = '/races/2099/nowhere';
    // The pages are the new race (kept hourly while it settles); the route still the previous
    // race, which ended 10 days ago
    writeBuild({ race, seconds: HOUR, key: '99998', pageKey: '99999', body: endedDaysAgo(10) });
    const newPages = run();
    expect(newPages.status).toBe(0);
    expect(newPages.output).toContain('is session 99999, the replay route /api/replays/99998');

    // The other way round: the previous race's pages (final, 30 days), the new race's route
    writeBuild({
      race,
      seconds: THIRTY_DAYS,
      key: '99999',
      pageKey: '99998',
      body: endedDaysAgo(1)
    });
    expect(run().status).toBe(0);
  });

  // The season boundary: the pages are the new season's first race, not committed yet; the route
  // still the last committed race (Abu Dhabi 2025)
  it("doesn't date a new season's race by the last committed race's replay", () => {
    writeBuild({
      race: '/races/2099/nowhere',
      seconds: HOUR,
      key: '9839',
      pageKey: '99999',
      body: endedDaysAgo(10)
    });

    const { status, output } = run();

    expect(status).toBe(0);
    expect(output).toContain('is session 99999, the replay route /api/replays/9839');
    expect(output).not.toContain('expected 2592000 s');
  });

  it("says why when it can't find the race page's session key", () => {
    const race = '/races/2099/nowhere';
    writeBuild({ race, seconds: HOUR, key: '99999', body: endedDaysAgo(10) });
    fs.writeFileSync(path.join(dir, 'server/app', `${race}.html`), '<html></html>');

    const { status, output } = run();

    expect(status).toBe(0);
    expect(output).toContain("couldn't read its session key from its HTML");
  });

  it("treats a timeline body that doesn't make a time as an unknown end", () => {
    const race = '/races/2099/nowhere';
    writeBuild({ race, seconds: HOUR, key: '99999', body: { t0: 'soon', duration: 5400 } });

    const { status, output } = run();

    expect(status).toBe(0);
    expect(output).toContain('its end time is unknown');
  });

  // A t0 ten days back: read as a time, the race would be final and an hour would fail
  it.each([
    ['a null duration', { duration: null }],
    ['no duration', { duration: undefined }],
    ['a zero duration', { duration: 0 }],
    ['a text duration', { duration: 'long' }],
    ['a null t0', { t0: null }]
  ])('treats a timeline body with %s as an unknown end', (_, fields) => {
    const race = '/races/2099/nowhere';
    writeBuild({ race, seconds: HOUR, key: '99999', body: { ...endedDaysAgo(10), ...fields } });

    const { status, output } = run();

    expect(output).toContain('its end time is unknown');
    expect(status).toBe(0);
  });

  it('fails with the skip hint when a manifest route is malformed', () => {
    fs.writeFileSync(
      path.join(dir, 'prerender-manifest.json'),
      JSON.stringify({ routes: { '/_not-found': route('/_not-found', false), '/broken': null } })
    );

    const { status, output } = run();

    expect(status).toBe(1);
    expect(output).toContain("Can't check");
    expect(output).toContain('SKIP_LIFETIME_CHECK=1 skips this check');
  });

  it("fails with the skip hint when the build's manifest can't be read", () => {
    const { status, output } = run();

    expect(status).toBe(1);
    expect(output).toContain("Can't read");
    expect(output).toContain('SKIP_LIFETIME_CHECK=1 skips this check');
  });

  it('is skipped with SKIP_LIFETIME_CHECK=1', () => {
    writeBuild({ race: '/races/2025/abu-dhabi', seconds: HOUR, key: '9839' });

    const { status, output } = run({ SKIP_LIFETIME_CHECK: '1' });

    expect(status).toBe(0);
    expect(output).toContain('Lifetime check skipped');
  });
});
