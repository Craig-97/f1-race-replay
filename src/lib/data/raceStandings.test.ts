// @vitest-environment node
import { cacheLife } from 'next/cache';
import { z } from 'zod';
import { getDrivers, getDriverStandings, getTeamStandings } from '~/lib/openf1';
import championshipDrivers from '~/lib/openf1/fixtures/championship_drivers.json';
import championshipTeams from '~/lib/openf1/fixtures/championship_teams.json';
import { ENDPOINT_SCHEMAS } from '~/lib/openf1/schemas';
import { currentOpenF1Fill } from '~/lib/openf1/usage';
import { ClassificationRow, Race } from '~/lib/season';
import { getRaceResult } from './raceResult';
import { getRaceStandings } from './raceStandings';
import { getSeason } from './season';
import absentDriverRows from '~/test/fixtures/absent-drivers.json';

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('~/lib/openf1', async importOriginal => ({
  ...(await importOriginal<object>()),
  getDrivers: vi.fn(),
  getDriverStandings: vi.fn(),
  getTeamStandings: vi.fn()
}));
vi.mock('./season', () => ({ getSeason: vi.fn() }));
vi.mock('./raceResult', () => ({ getRaceResult: vi.fn() }));

const drivers = z.array(ENDPOINT_SCHEMAS.championship_drivers).parse(championshipDrivers);
const teams = z.array(ENDPOINT_SCHEMAS.championship_teams).parse(championshipTeams);
const absentDrivers = z.array(ENDPOINT_SCHEMAS.drivers).parse(absentDriverRows);

const race = (fields: Pick<Race, 'round' | 'sessionKey' | 'meetingKey'>): Race => ({
  year: 2024,
  slug: `round-${fields.round}`,
  circuitKey: 1,
  sessions: [],
  qualifyingKey: null,
  sprint: null,
  name: 'Grand Prix',
  circuit: 'Circuit',
  country: 'Country',
  countryCode: 'CTY',
  startsAt: '2024-11-03T15:30:00Z',
  endsAt: '2024-11-03T17:30:00Z',
  gmtOffset: '00:00:00',
  localDate: '2024-11-03',
  status: 'finished',
  ...fields
});

// Bahrain (round 1), a cancelled race, Mexico City (round 20), São Paulo (round 21)
const season: Race[] = [
  race({ round: 1, sessionKey: 9472, meetingKey: 1229 }),
  { ...race({ round: null, sessionKey: 9500, meetingKey: 1240 }), slug: null, status: 'cancelled' },
  race({ round: 20, sessionKey: 9625, meetingKey: 1248 }),
  race({ round: 21, sessionKey: 9636, meetingKey: 1249 })
];

const classified = (driverNumber: number, team: string) =>
  ({
    driverNumber,
    code: String(driverNumber),
    name: 'A B',
    surname: 'B',
    team
  }) as ClassificationRow;

const classification = [
  classified(10, 'Alpine'),
  classified(50, 'Haas F1 Team'),
  classified(43, 'Williams')
];

const saoPaulo = () => getRaceStandings({ year: 2024, sessionKey: 9636 });
const lifetime = () => vi.mocked(cacheLife).mock.calls.map(([profile]) => profile);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSeason).mockResolvedValue(season);
  vi.mocked(getRaceResult).mockResolvedValue(classification);
  vi.mocked(getDriverStandings).mockResolvedValue(drivers);
  vi.mocked(getTeamStandings).mockResolvedValue(teams);
  vi.mocked(getDrivers).mockResolvedValue(absentDrivers);
});

describe('getRaceStandings', () => {
  it('asks for both meetings in one request per table, and for the absent drivers once', async () => {
    await saoPaulo();

    expect(getDriverStandings).toHaveBeenCalledExactlyOnceWith({ meetingKey: [1248, 1249] });
    expect(getTeamStandings).toHaveBeenCalledExactlyOnceWith({ meetingKey: [1248, 1249] });
    expect(getDrivers).toHaveBeenCalledExactlyOnceWith({
      driverNumber: [20, 3, 2],
      meetingKey: { gte: 1229, lte: 1249 }
    });
  });

  it('looks the season up inside its measured fill, so the deadline covers it', async () => {
    let insideFill: boolean | undefined;
    vi.mocked(getSeason).mockImplementation(async () => {
      insideFill = currentOpenF1Fill() !== undefined;
      return season;
    });

    await saoPaulo();

    expect(insideFill).toBe(true);
  });

  it("names a sprint-only driver from this weekend's entry", async () => {
    // As if Ricciardo had driven the sprint (9635) but not the race
    vi.mocked(getDrivers).mockResolvedValue([
      ...absentDrivers,
      { ...absentDrivers[2], meetingKey: 1249, sessionKey: 9635, teamName: 'Sprint team' }
    ]);

    const standings = await saoPaulo();

    expect(standings.drivers?.find(row => row.driverNumber === 3)).toMatchObject({
      name: 'Daniel Ricciardo',
      team: 'Sprint team'
    });
  });

  it('compares with the previous round, noting the sprint, and keeps it for good', async () => {
    const standings = await saoPaulo();

    expect(standings).toMatchObject({ round: 21, previousRound: 20, includesSprint: true });
    expect(standings.drivers?.[0]).toMatchObject({ driverNumber: 10, previousPosition: 16 });
    expect(standings.drivers?.find(row => row.driverNumber === 3)?.name).toBe('Daniel Ricciardo');
    expect(standings.teams?.[0]).toMatchObject({ team: 'Alpine', pointsGained: 35 });
    expect(lifetime()).toEqual(['max']);
  });

  it("doesn't look anyone up when every driver raced", async () => {
    vi.mocked(getDriverStandings).mockResolvedValue(
      drivers.filter(row => [10, 50, 43].includes(row.driverNumber))
    );

    await saoPaulo();

    expect(getDrivers).not.toHaveBeenCalled();
    expect(lifetime()).toEqual(['max']);
  });

  it('uses fallback names and rechecks hourly when the lookup fails', async () => {
    vi.mocked(getDrivers).mockRejectedValue(new Error('OpenF1 is busy'));

    const standings = await saoPaulo();

    expect(standings.drivers?.find(row => row.driverNumber === 3)?.name).toBe('Car 3');
    expect(lifetime()).toEqual(['hours']);
  });

  it('rechecks hourly while a table has no rows for the race', async () => {
    vi.mocked(getTeamStandings).mockResolvedValue(teams.filter(row => row.sessionKey !== 9636));

    const standings = await saoPaulo();

    expect(standings.teams).toBeNull();
    expect(standings.drivers).not.toBeNull();
    expect(lifetime()).toEqual(['hours']);
  });

  it('has no previous round in round 1, and asks for its own meeting only', async () => {
    // Drivers 20, 3 and 2 are in the standings but not the classification
    vi.mocked(getDrivers).mockResolvedValue(
      absentDrivers.map(driver => ({ ...driver, meetingKey: 1229, sessionKey: 9466 }))
    );
    vi.mocked(getDriverStandings).mockResolvedValue(
      drivers
        .filter(row => row.sessionKey === 9636)
        .map(row => ({ ...row, meetingKey: 1229, sessionKey: 9472, positionStart: null }))
    );
    vi.mocked(getTeamStandings).mockResolvedValue([]);

    const standings = await getRaceStandings({ year: 2024, sessionKey: 9472 });

    expect(getDriverStandings).toHaveBeenCalledWith({ meetingKey: 1229 });
    // Its own weekend's sessions, for a driver who only drove the sprint
    expect(getDrivers).toHaveBeenCalledExactlyOnceWith({
      driverNumber: [20, 3, 2],
      meetingKey: { gte: 1229, lte: 1229 }
    });
    expect(standings).toMatchObject({ round: 1, previousRound: null, includesSprint: false });
    expect(standings.drivers?.find(row => row.driverNumber === 2)?.name).toBe('Logan Sargeant');
    expect(lifetime()).toEqual(['hours']);
  });

  it('throws when OpenF1 fails on the standings, so nothing is cached', async () => {
    vi.mocked(getDriverStandings).mockRejectedValue(new Error('OpenF1 is down'));

    await expect(saoPaulo()).rejects.toThrow('OpenF1 is down');
  });

  // The 429 inside the race result read by the standings: a new error (`rethrowFresh`), so the
  // remote fill fails in a build too and no entry holds the nested failure; no lifetime is set
  it('throws a new error when the classification it reads fails, setting no lifetime', async () => {
    const nested = new Error('OpenF1 rate limit (429)');
    vi.mocked(getRaceResult).mockRejectedValue(nested);

    await expect(saoPaulo()).rejects.toMatchObject({
      message: `Standings 9636: race result failed`,
      cause: nested
    });
    expect(cacheLife).not.toHaveBeenCalled();
  });

  it('throws a new error when the season it reads fails', async () => {
    const nested = new Error('OpenF1 rate limit (429)');
    vi.mocked(getSeason).mockRejectedValue(nested);

    await expect(saoPaulo()).rejects.toMatchObject({
      message: `Standings 9636: season 2024 failed`,
      cause: nested
    });
    expect(cacheLife).not.toHaveBeenCalled();
  });

  // The race result it reads may be a day-old copy from before the result was final
  it('rechecks hourly until a day after the result can no longer change', async () => {
    const endsAt = Date.parse('2024-11-03T17:30:00Z');
    const day = 24 * 60 * 60 * 1000;
    vi.useFakeTimers({ now: endsAt + 4 * day - 1, toFake: ['Date'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });

    await saoPaulo();
    expect(lifetime()).toEqual(['hours']);

    vi.mocked(cacheLife).mockClear();
    vi.setSystemTime(endsAt + 4 * day);
    await saoPaulo();
    expect(lifetime()).toEqual(['max']);
  });
});
