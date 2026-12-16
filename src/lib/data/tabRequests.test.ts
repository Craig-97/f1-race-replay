// @vitest-environment node
import { cacheLife } from 'next/cache';
import championshipDrivers from '~/lib/openf1/fixtures/championship_drivers.json';
import championshipTeams from '~/lib/openf1/fixtures/championship_teams.json';
import lapRows from '~/lib/openf1/fixtures/laps.json';
import stintRows from '~/lib/openf1/fixtures/stints.json';
import { ClassificationRow } from '~/lib/season';
import { getFastestLaps } from './fastestLaps';
import { getRaceResult } from './raceResult';
import { getRaceStandings } from './raceStandings';
import { getSeason } from './season';
import absentDriverRows from '~/test/fixtures/absent-drivers.json';
import { makeRace, makeRow } from '~/test/races';

/*
 * What opening each results tab asks OpenF1 for (AC5), through the real getters and client with
 * only `fetch` replaced. The season and the classification are already cached by then (the hero
 * and podium load them), so they're mocked.
 */
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('./season', () => ({ getSeason: vi.fn() }));
vi.mock('./raceResult', () => ({ getRaceResult: vi.fn() }));

const BASE = 'https://api.openf1.org/v1/';
const requested: string[] = [];

const BODIES: Record<string, unknown> = {
  laps: lapRows,
  stints: stintRows,
  championship_drivers: championshipDrivers,
  championship_teams: championshipTeams,
  drivers: absentDriverRows
};

const classified = (...numbers: number[]): ClassificationRow[] =>
  numbers.map(driverNumber => makeRow({ driverNumber, code: String(driverNumber) }));

const saoPaulo = () => getRaceStandings({ year: 2024, sessionKey: 9636 });

describe('the OpenF1 requests of each results tab', () => {
  beforeEach(() => {
    requested.length = 0;
    vi.mocked(cacheLife).mockClear();
    vi.stubGlobal('fetch', (url: string) => {
      requested.push(url.replace(BASE, ''));
      const endpoint = url.replace(BASE, '').split('?')[0];
      return Promise.resolve(new Response(JSON.stringify(BODIES[endpoint])));
    });
    vi.mocked(getSeason).mockResolvedValue([
      makeRace({ year: 2024, round: 1, sessionKey: 9472, meetingKey: 1229 }),
      makeRace({ year: 2024, round: 20, sessionKey: 9625, meetingKey: 1248 }),
      makeRace({ year: 2024, round: 21, sessionKey: 9636, meetingKey: 1249 })
    ]);
    vi.mocked(getRaceResult).mockResolvedValue(classified(10, 50, 43));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks for the laps and stints only when Fastest laps is opened', async () => {
    vi.mocked(getRaceResult).mockResolvedValue(classified(1, 4, 81));

    const rows = await getFastestLaps(9839);

    expect(requested.toSorted()).toEqual(['laps?session_key=9839', 'stints?session_key=9839']);
    expect(rows).toHaveLength(3);
    expect(vi.mocked(cacheLife).mock.calls).toEqual([[rows[0].time === null ? 'hours' : 'max']]);
  });

  it('rechecks hourly while OpenF1 has no laps for the race', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve(new Response('{"detail":"No results found."}', { status: 404 }))
    );

    const rows = await getFastestLaps(9839);

    expect(rows.every(row => row.time === null)).toBe(true);
    expect(vi.mocked(cacheLife).mock.calls).toEqual([['hours']]);
  });

  it('asks for the two standings, and the drivers who did not race, for the Championship', async () => {
    await saoPaulo();

    expect(requested.toSorted()).toEqual([
      'championship_drivers?meeting_key=1248&meeting_key=1249',
      'championship_teams?meeting_key=1248&meeting_key=1249',
      'drivers?driver_number=20&driver_number=3&driver_number=2&meeting_key%3E=1229&meeting_key%3C=1249'
    ]);
  });

  it('asks for the two standings only when everyone raced', async () => {
    vi.mocked(getRaceResult).mockResolvedValue(classified(10, 50, 43, 20, 3, 2));

    await saoPaulo();

    expect(requested.toSorted()).toEqual([
      'championship_drivers?meeting_key=1248&meeting_key=1249',
      'championship_teams?meeting_key=1248&meeting_key=1249'
    ]);
  });

  it('shows no tables, rechecked hourly, when OpenF1 has no standings at all', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve(new Response('{"detail":"No results found."}', { status: 404 }))
    );

    const standings = await saoPaulo();

    expect(standings).toMatchObject({ drivers: null, teams: null, previousRound: null });
    expect(vi.mocked(cacheLife).mock.calls).toEqual([['hours']]);
  });

  it('logs the OpenF1 usage of each tab as its own line', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      await getFastestLaps(9839);
      await saoPaulo();

      const lines = (log.mock.calls as unknown[][])
        .filter(([label]) => label === 'OpenF1 usage')
        .map(([, line]) => JSON.parse(line as string));
      expect(lines).toEqual([
        expect.objectContaining({ scope: 'fastest-laps', key: 9839, outcome: 'ok', requests: 2 }),
        expect.objectContaining({ scope: 'standings', key: 9636, outcome: 'ok', requests: 3 })
      ]);
    } finally {
      log.mockRestore();
    }
  });
});
