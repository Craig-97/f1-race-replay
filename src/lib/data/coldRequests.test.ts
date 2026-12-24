// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { FIRST_SEASON } from '~/lib/season';
import { getBuiltRace } from './builtRace';
import { getFastestLaps } from './fastestLaps';
import { getFinishedSeason } from './finishedSeasons';
import { getLapHistory } from './lapHistory';
import { getOpeningLap } from './openingLap';
import { getQualifying } from './qualifying';
import { getRaceResult } from './raceResult';
import { getRaceStandings } from './raceStandings';
import { getReplayTimeline } from './replay';
import { resultOptions } from './resultOptions';
import { getLatestRace, getRace, getSeason, getSeasonYears } from './season';
import { clearMemoized } from '~/test/memoize';
import { committedRace, stubOpenF1 } from '~/test/openf1Stub';

/*
 * How many OpenF1 requests a cold route costs (TS-01), through the real data layer: the getters,
 * the client, Zod and the measured fills, with only `fetch` replaced by the fixture race
 * (`openf1Stub`: three cars, so one location batch).
 *
 * `'use cache'` does nothing under Vitest, so the cache is emulated, as a cold route fills each
 * entry once however many components read it:
 * - the cached functions other modules import are memoized on their arguments (`memoizeExports`),
 *   so each distinct entry (`final` included) fills once;
 * - the timeline build is cached inside its module, so the build it runs (`assembleTimeline`) is
 *   memoized on the same race fields its entry is keyed on;
 * - the season fill only its own module calls can't be wrapped: its fills (`OpenF1 usage`
 *   lines) count once per year, which is what its entry is keyed on.
 * Every request must fall inside a measured fill, so none escapes the count.
 *
 * No race is committed here (src/test/setup.ts), so these are the costs of a race that isn't yet;
 * a committed one costs nothing (committedRaces.test.ts).
 *
 * The clock is mid-December 2026: every season we show is committed (src/data/seasons.json), so
 * no route asks for a season. A real race adds a location request per 5 cars beyond the first
 * 5: a 20-car race costs 3 more than the fixture in each count that builds a replay.
 */
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
const { memoized } = vi.hoisted(() => ({
  memoized: async (load: () => Promise<object>) =>
    (await import('~/test/memoize')).memoizeExports(await load())
}));
vi.mock('./raceData', importOriginal => memoized(importOriginal));
vi.mock('./raceResult', importOriginal => memoized(importOriginal));
vi.mock('./lapHistory', importOriginal => memoized(importOriginal));
vi.mock('./qualifying', importOriginal => memoized(importOriginal));
vi.mock('./fastestLaps', importOriginal => memoized(importOriginal));
vi.mock('./raceStandings', importOriginal => memoized(importOriginal));
vi.mock('./openingLap', importOriginal => memoized(importOriginal));
vi.mock('./builtRace', importOriginal => memoized(importOriginal));
// The timeline's cache entry is keyed on the race the build reads, as `assembleTimeline` is
// called: a second build of the same race costs nothing, a split entry a whole build
vi.mock('./assembleTimeline', importOriginal => memoized(importOriginal));
// The app's 30-a-minute throttle would make the counts wait out real minutes
vi.mock('~/lib/openf1/throttle', () => ({
  createThrottle:
    () =>
    <T>(task: () => Promise<T>) =>
      task()
}));

interface Fill {
  scope: string;
  key: string | number;
  requests: number;
}

let openf1: ReturnType<typeof stubOpenF1>;
let log: ReturnType<typeof vi.spyOn>;

const fills = () =>
  (log.mock.calls as unknown[][])
    .filter(([label]) => label === 'OpenF1 usage')
    .map(([, line]) => JSON.parse(line as string) as Fill);

// The fill of the cached season, which only its own module calls, so it can't be memoized
const UNWRAPPED_FILLS = new Set(['season']);

/* The requests a cold cache would send: a season's fill once per year */
const coldRequests = () => {
  const all = fills();
  // Every request was sent inside a measured fill
  expect(all.reduce((sum, fill) => sum + fill.requests, 0)).toBe(openf1.urls.length);
  const seen = new Set<string>();
  return all
    .filter(({ scope, key }) => {
      if (!UNWRAPPED_FILLS.has(scope)) return true;
      const id = `${scope} ${key}`;
      return !seen.has(id) && seen.add(id).size > 0;
    })
    .reduce((sum, fill) => sum + fill.requests, 0);
};

/* The endpoints of the distinct fills' requests, sorted: which requests a cold route sends */
const coldEndpoints = () => {
  const seen = new Set<string>();
  return openf1.urls
    .filter(url => !seen.has(url) && seen.add(url).size > 0)
    .map(url => url.split('?')[0])
    .toSorted();
};

/* What the race page's layout and classification await (`raceFrom`, `resultFrom`) */
const racePage = async (year: number, slug: string) => {
  const race = await getRace(year, slug);
  if (race?.status !== 'finished') throw new Error(`${year} ${slug} isn't a finished race`);
  await Promise.all([
    getBuiltRace(),
    getRaceResult({
      sessionKey: race.sessionKey,
      endsAt: race.endsAt,
      qualifyingKey: race.qualifyingKey
    })
  ]);
  return race;
};

// What the memoizing stands in for: each of these functions is cached in the app
const CACHED = {
  'raceData.ts': ['getRaceDrivers', 'getRaceLaps', 'getRaceStints', 'getRaceResultRows'],
  // The getters answer from committed races first; what they fall back to is cached
  'raceResult.ts': ['fetchRaceResult'],
  'fastestLaps.ts': ['fetchFastestLaps'],
  'qualifying.ts': ['fetchQualifying'],
  'lapHistory.ts': ['fetchLapHistory'],
  'seasonStats.ts': ['fetchSeasonStats'],
  'telemetry.ts': ['fetchTelemetry'],
  'raceStandings.ts': ['fetchRaceStandings'],
  'openingLap.ts': ['cutOpeningLap'],
  'builtRace.ts': ['getBuiltRace'],
  // `assembleTimeline` isn't cached itself: `buildTimeline`, which calls it, is
  'replay.ts': ['buildTimeline']
};

describe('the cache the counts assume', () => {
  // Memoizing a function that lost its `'use cache'` would hide the requests it now repeats
  it.each(Object.entries(CACHED))('is in place in %s', (file, names) => {
    const source = fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');
    for (const name of names) {
      const body = source.slice(source.indexOf(`const ${name} = async`));
      expect(body.slice(0, body.indexOf('\n};')), name).toMatch(/^\s*'use cache[:']/m);
    }
  });
});

describe('the OpenF1 requests of a cold route', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.parse('2026-12-16T12:00:00Z'));
    clearMemoized();
    openf1 = stubOpenF1();
    vi.stubGlobal('fetch', openf1.fetch);
    log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('sends 3 for a race page: the classification, its drivers and the grid', async () => {
    await racePage(2025, 'abu-dhabi');

    expect(coldRequests()).toBe(3);
    expect(coldEndpoints()).toEqual(['drivers', 'session_result', 'starting_grid']);
  });

  it('adds 2 for Qualifying, and 2 for the lap chart, tyres and Compare together', async () => {
    const race = await racePage(2025, 'abu-dhabi');
    const page = coldRequests();

    await getQualifying(resultOptions(race));
    const qualifying = coldRequests() - page;
    await getLapHistory(resultOptions(race));
    await getLapHistory(resultOptions(race));
    const laps = coldRequests() - page - qualifying;

    expect([qualifying, laps]).toEqual([2, 2]);
  });

  it('adds 2 for Fastest laps and 3 for Championship', async () => {
    const race = await racePage(2025, 'abu-dhabi');
    const page = coldRequests();

    await getFastestLaps({
      sessionKey: race.sessionKey,
      endsAt: race.endsAt,
      qualifyingKey: race.qualifyingKey
    });
    const fastestLaps = coldRequests() - page;
    await getRaceStandings({ year: race.year, sessionKey: race.sessionKey });
    const championship = coldRequests() - page - fastestLaps;

    expect([page, fastestLaps, championship]).toEqual([3, 2, 3]);
  });

  it('sends 12 for a 2023 replay, none of them for a season', async () => {
    // The replay page's lookup, then the replay route's timeline
    const race = await getRace(2023, 'abu-dhabi');
    const result = await getReplayTimeline(race!.sessionKey);

    expect(result.ok).toBe(true);
    expect(coldRequests()).toBe(12);
    expect(coldEndpoints()).toEqual([
      'drivers',
      'intervals',
      'laps',
      'location',
      'overtakes',
      'pit',
      'position',
      'race_control',
      'session_result',
      'stints',
      'team_radio',
      'weather'
    ]);
  });

  it('sends no season request for a 2023 replay while a new season is still running', async () => {
    // A season far enough ahead never to be committed: the race lookup must find 2023 without
    // asking OpenF1 for the seasons after 2026 (SV-05)
    vi.setSystemTime(Date.parse('2099-05-01T12:00:00Z'));
    expect(getFinishedSeason(2099)).toBeUndefined();

    const result = await getReplayTimeline(committedRace(2023, 'abu-dhabi').race.sessionKey);

    expect(result.ok).toBe(true);
    expect(coldRequests()).toBe(12);
    expect(coldEndpoints()).not.toContain('sessions');
  });

  it("sends 16 for a build's fills: the latest race's data, timeline and standings", async () => {
    // Every page's `generateStaticParams`
    const [built, latest, years] = await Promise.all([
      getBuiltRace(),
      getLatestRace(),
      getSeasonYears()
    ]);
    expect(latest).toEqual(committedRace(2026, 'abu-dhabi').race);
    expect(built).toEqual(latest);
    expect(years[0]).toBe(FIRST_SEASON);
    const { year, slug, sessionKey } = latest!;

    await Promise.all([
      // `/`: the latest race's opening lap, and the calendar
      getOpeningLap(sessionKey),
      // Each season page
      ...years.map(season => getSeason(season)),
      // The latest race's page and its tabs
      racePage(year, slug!),
      getFastestLaps(resultOptions(latest!)),
      getRaceStandings({ year, sessionKey }),
      // Its replay page and replay route
      getRace(year, slug!),
      getReplayTimeline(sessionKey)
    ]);

    expect(coldRequests()).toBe(16);
    expect(coldEndpoints()).toEqual([
      'championship_drivers',
      'championship_teams',
      'drivers',
      // The driver in the standings who didn't race
      'drivers',
      'intervals',
      'laps',
      'location',
      'overtakes',
      'pit',
      'position',
      'race_control',
      'session_result',
      'starting_grid',
      'stints',
      'team_radio',
      'weather'
    ]);
  });
});
