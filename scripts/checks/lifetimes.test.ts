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

/* A build whose latest race is `race`, every route of it at `seconds`, replay key `key` */
const writeBuild = ({
  race,
  seconds,
  key,
  body
}: {
  race: string;
  seconds: number;
  key: string;
  body?: object;
}) => {
  const routes = {
    '/_not-found': route('/_not-found', false),
    [race]: route('/races/[year]/[slug]', seconds),
    [`${race}/fastest-laps`]: route('/races/[year]/[slug]/fastest-laps', seconds),
    [`${race}/championship`]: route('/races/[year]/[slug]/championship', seconds),
    [`${race}/replay`]: route('/races/[year]/[slug]/replay', seconds),
    [`/api/replays/${key}`]: route('/api/replays/[sessionKey]', seconds)
  };
  fs.writeFileSync(path.join(dir, 'prerender-manifest.json'), JSON.stringify({ routes }));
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

  it('is skipped with SKIP_LIFETIME_CHECK=1', () => {
    writeBuild({ race: '/races/2025/abu-dhabi', seconds: HOUR, key: '9839' });

    const { status, output } = run({ SKIP_LIFETIME_CHECK: '1' });

    expect(status).toBe(0);
    expect(output).toContain('Lifetime check skipped');
  });
});
