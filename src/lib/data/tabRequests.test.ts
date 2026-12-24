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
// The shared getters' own lifetimes are tested in raceData.test.ts
vi.mock('./raceData', async () => (await import('~/test/raceData')).raceDataPassThrough());
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('./season', () => ({ getSeason: vi.fn() }));
vi.mock('./raceResult', () => ({ getRaceResult: vi.fn() }));
// Which requests each tab sends is the point here, not their pacing: the app's 30-a-minute
// throttle would make the later tests in this file wait out a real minute
vi.mock('~/lib/openf1/throttle', () => ({
  createThrottle:
    () =>
    <T>(task: () => Promise<T>) =>
      task()
}));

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

// Long settled: its result can't change any more
const abuDhabi2025 = { sessionKey: 9839, endsAt: '2025-12-07T15:00:00Z', qualifyingKey: null };

// A race end this many hours before the (frozen) test clock
const NOW = Date.parse('2026-12-16T12:00:00Z');
const endedHoursAgo = (hours: number) => new Date(NOW - hours * 60 * 60 * 1000).toISOString();

describe('the OpenF1 requests of each results tab', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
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
    vi.mocked(getRaceResult)
      .mockReset()
      .mockResolvedValue(classified(10, 50, 43));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('asks for the laps and stints only when Fastest laps is opened', async () => {
    vi.mocked(getRaceResult).mockResolvedValue(classified(1, 4, 81));

    const rows = await getFastestLaps(abuDhabi2025);

    expect(requested.toSorted()).toEqual(['laps?session_key=9839', 'stints?session_key=9839']);
    expect(rows).toHaveLength(3);
    expect(rows.some(row => row.time !== null)).toBe(true);
    expect(getRaceResult).toHaveBeenCalledWith(abuDhabi2025);
    expect(vi.mocked(cacheLife).mock.calls).toEqual([['max']]);
  });

  it('rechecks hourly while OpenF1 has no laps for the race', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve(new Response('{"detail":"No results found."}', { status: 404 }))
    );

    const rows = await getFastestLaps(abuDhabi2025);

    expect(rows.every(row => row.time === null)).toBe(true);
    expect(vi.mocked(cacheLife).mock.calls).toEqual([['hours']]);
  });

  it('rechecks the fastest laps hourly while the result may change', async () => {
    vi.mocked(getRaceResult).mockResolvedValue(classified(1, 4, 81));

    const rows = await getFastestLaps({ ...abuDhabi2025, endsAt: endedHoursAgo(30) });

    expect(rows.some(row => row.time !== null)).toBe(true);
    expect(vi.mocked(cacheLife).mock.calls).toEqual([['hours']]);
  });

  it('waits a day past the 3 days before keeping the fastest laps for good', async () => {
    // The classification it reads is a cached copy up to a day old: at 3 days it may predate a
    // last-minute penalty, so only from 4 days is it sure to be the final one
    vi.mocked(getRaceResult).mockResolvedValue(classified(1, 4, 81));

    await getFastestLaps({ ...abuDhabi2025, endsAt: endedHoursAgo(72) });
    await getFastestLaps({ ...abuDhabi2025, endsAt: endedHoursAgo(96 - 1 / 60) });
    await getFastestLaps({ ...abuDhabi2025, endsAt: endedHoursAgo(96) });

    expect(vi.mocked(cacheLife).mock.calls).toEqual([['hours'], ['hours'], ['max']]);
  });

  // A new error makes the remote fill fail in a build too, so no entry holds the nested one
  it('fails the fastest laps with a new error when the race result it reads fails', async () => {
    const nested = new Error('OpenF1 rate limit (429)');
    vi.mocked(getRaceResult).mockRejectedValueOnce(nested);

    const error = await getFastestLaps(abuDhabi2025).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      message: 'Fastest laps 9839: race result failed',
      cause: nested
    });
    expect(cacheLife).not.toHaveBeenCalled();
  });

  it('waits a day past the 3 days before keeping complete standings for good', async () => {
    vi.mocked(getRaceResult).mockResolvedValue(classified(10, 50, 43, 20, 3, 2));
    const endingAgo = (hours: number) => [
      makeRace({ year: 2024, round: 1, sessionKey: 9472, meetingKey: 1229 }),
      makeRace({ year: 2024, round: 20, sessionKey: 9625, meetingKey: 1248 }),
      makeRace({
        year: 2024,
        round: 21,
        sessionKey: 9636,
        meetingKey: 1249,
        endsAt: endedHoursAgo(hours)
      })
    ];

    vi.mocked(getSeason).mockResolvedValue(endingAgo(72));
    await saoPaulo();
    vi.mocked(getSeason).mockResolvedValue(endingAgo(96));
    await saoPaulo();

    expect(vi.mocked(cacheLife).mock.calls).toEqual([['hours'], ['max']]);
  });

  it('keeps complete standings for good once the result is final, hours until then', async () => {
    vi.mocked(getRaceResult).mockResolvedValue(classified(10, 50, 43, 20, 3, 2));

    await saoPaulo();
    expect(vi.mocked(cacheLife).mock.calls).toEqual([['max']]);

    vi.mocked(cacheLife).mockClear();
    vi.mocked(getSeason).mockResolvedValue([
      makeRace({ year: 2024, round: 1, sessionKey: 9472, meetingKey: 1229 }),
      makeRace({ year: 2024, round: 20, sessionKey: 9625, meetingKey: 1248 }),
      makeRace({
        year: 2024,
        round: 21,
        sessionKey: 9636,
        meetingKey: 1249,
        endsAt: endedHoursAgo(30)
      })
    ]);
    await saoPaulo();
    expect(vi.mocked(cacheLife).mock.calls).toEqual([['hours']]);
    expect(getRaceResult).toHaveBeenLastCalledWith({
      sessionKey: 9636,
      endsAt: endedHoursAgo(30),
      qualifyingKey: 9835
    });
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

  it('logs the OpenF1 usage of each fill as its own line', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      await getFastestLaps(abuDhabi2025);
      await saoPaulo();

      const lines = (log.mock.calls as unknown[][])
        .filter(([label]) => label === 'OpenF1 usage')
        .map(([, line]) => JSON.parse(line as string));
      // Fastest laps' laps and stints come through the shared getters, a line each
      expect(lines).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ scope: 'race-laps', key: 9839, outcome: 'ok', requests: 1 }),
          expect.objectContaining({ scope: 'race-stints', key: 9839, outcome: 'ok', requests: 1 }),
          expect.objectContaining({ scope: 'standings', key: 9636, outcome: 'ok', requests: 3 })
        ])
      );
      expect(lines).toHaveLength(3);
    } finally {
      log.mockRestore();
    }
  });
});
