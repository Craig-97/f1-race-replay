// @vitest-environment node
import { z } from 'zod';
import championshipDrivers from '~/lib/openf1/fixtures/championship_drivers.json';
import championshipTeams from '~/lib/openf1/fixtures/championship_teams.json';
import { ENDPOINT_SCHEMAS } from '~/lib/openf1/schemas';
import { ClassificationRow, FALLBACK_TEAM_COLOUR } from '~/lib/season';
import { absentDriverNumbers, buildDriverStandings, buildTeamStandings } from './buildStandings';
import absentDriverRows from '~/test/fixtures/absent-drivers.json';
import championshipDrivers2025 from '~/test/fixtures/championship-drivers-2025.json';

/*
 * 2024 São Paulo (meeting 1249: sprint 9635, race 9636) after Mexico City (race 9625), trimmed to
 * Gasly, Bearman and Colapinto, who raced, and Magnussen, Ricciardo and Sargeant, who didn't
 */
const drivers = z.array(ENDPOINT_SCHEMAS.championship_drivers).parse(championshipDrivers);
const teams = z.array(ENDPOINT_SCHEMAS.championship_teams).parse(championshipTeams);
const absentDrivers = z.array(ENDPOINT_SCHEMAS.drivers).parse(absentDriverRows);
// 2025 Abu Dhabi (race 9839) after Qatar (meeting 1275: sprint 9845, race 9850)
const drivers2025 = z.array(ENDPOINT_SCHEMAS.championship_drivers).parse(championshipDrivers2025);

const SAO_PAULO = 9636;
const MEXICO_CITY = 9625;

const classified = (
  driverNumber: number,
  fields: Pick<ClassificationRow, 'code' | 'name' | 'team'>
): ClassificationRow => ({
  position: null,
  driverNumber,
  surname: fields.name.split(' ').at(-1)!,
  teamColour: `#00000${driverNumber % 10}`,
  laps: 69,
  points: 0,
  status: 'finished',
  duration: null,
  gapToLeader: null,
  ...fields
});

const classification = [
  classified(10, { code: 'GAS', name: 'Pierre Gasly', team: 'Alpine' }),
  classified(50, { code: 'BEA', name: 'Oliver Bearman', team: 'Haas F1 Team' }),
  classified(43, { code: 'COL', name: 'Franco Colapinto', team: 'Williams' })
];

const saoPaulo = <S extends { meetingKey: number; sessionKey: number }>(rows: S[]) => ({
  rows: rows.filter(row => row.meetingKey === 1249),
  raceSessionKey: SAO_PAULO,
  previousRows: rows.filter(row => row.sessionKey === MEXICO_CITY)
});

const standings = (overrides: Partial<Parameters<typeof buildDriverStandings>[0]> = {}) =>
  buildDriverStandings({ ...saoPaulo(drivers), classification, absentDrivers, ...overrides })!;

const byCode = (rows: { code: string }[]) => Object.fromEntries(rows.map(row => [row.code, row]));

describe('buildDriverStandings', () => {
  it("orders the race session's standings and compares them with the previous race", () => {
    const rows = standings();

    expect(rows.map(row => [row.code, row.previousPosition, row.position])).toEqual([
      ['GAS', 16, 12],
      ['MAG', 13, 15],
      ['RIC', 15, 17],
      ['BEA', 17, 18],
      ['COL', 18, 19],
      ['SAR', 22, 22]
    ]);
  });

  it("counts the whole weekend's points, sprint included", () => {
    expect(byCode(standings()).GAS).toMatchObject({
      points: 26,
      previousPoints: 9,
      pointsGained: 17
    });
  });

  it('names the drivers who raced from the classification', () => {
    expect(byCode(standings()).GAS).toMatchObject({
      driverNumber: 10,
      name: 'Pierre Gasly',
      surname: 'Gasly',
      team: 'Alpine',
      teamColour: '#000000',
      raced: true
    });
  });

  it("names the drivers who didn't race from their latest entry, not the greatest session key", () => {
    const { RIC, SAR } = byCode(standings());

    expect(RIC).toMatchObject({
      driverNumber: 3,
      name: 'Daniel Ricciardo',
      surname: 'Ricciardo',
      team: 'RB',
      teamColour: '#6692FF',
      raced: false
    });
    // Session 9673 (meeting 1233) has a greater key than his last race, 9582 (meeting 1243)
    const renamed = absentDrivers.map(driver =>
      driver.sessionKey === 9673 ? { ...driver, teamName: 'Old team' } : driver
    );
    expect(byCode(standings({ absentDrivers: renamed })).SAR).toMatchObject({
      ...SAR,
      team: 'Williams'
    });
  });

  it('falls back to the car number when a name was not found', () => {
    const rows = standings({ absentDrivers: [] });

    expect(rows.find(row => row.driverNumber === 2)).toMatchObject({
      code: '2',
      name: 'Car 2',
      surname: 'Car 2',
      team: '',
      teamColour: FALLBACK_TEAM_COLOUR,
      raced: false
    });
  });

  it("compares with the previous race, not its sprint (2025 Abu Dhabi after Qatar's sprint weekend)", () => {
    const rows = buildDriverStandings({
      rows: drivers2025.filter(row => row.meetingKey === 1276),
      raceSessionKey: 9839,
      previousRows: drivers2025.filter(row => row.sessionKey === 9850),
      classification: [],
      absentDrivers: []
    })!;

    expect(
      rows.map(row => [row.driverNumber, row.previousPosition, row.position, row.pointsGained])
    ).toEqual([
      [4, 1, 1, 15],
      [1, 2, 2, 25],
      [81, 3, 3, 18],
      [63, 4, 4, 10],
      [12, 7, 7, 0],
      [43, 20, 20, 0]
    ]);
  });

  it("uses the start of the weekend's first session when the previous race has no rows", () => {
    const rows = standings({ previousRows: [] });

    // The sprint's start: the same as after Mexico City
    expect(byCode(rows).GAS).toMatchObject({ previousPosition: 16, previousPoints: 9 });
    expect(rows.every(row => row.previousPosition !== null)).toBe(true);
  });

  it('has nothing to compare in round 1 (2023 Bahrain has no starting position)', () => {
    const [gasly] = buildDriverStandings({
      rows: drivers.filter(row => row.meetingKey === 1141),
      raceSessionKey: 7953,
      previousRows: [],
      classification,
      absentDrivers: []
    })!;

    expect(gasly).toMatchObject({
      position: 9,
      previousPosition: null,
      points: 2,
      previousPoints: null,
      pointsGained: 2
    });
  });

  it('marks a driver with no earlier standing as new', () => {
    const rows = standings({
      previousRows: saoPaulo(drivers).previousRows.filter(row => row.driverNumber !== 43)
    });

    expect(byCode(rows).COL).toMatchObject({
      previousPosition: null,
      previousPoints: null,
      points: 5,
      pointsGained: 5
    });
  });

  it('is null when OpenF1 has no rows for the race session yet', () => {
    expect(standings({ rows: drivers.filter(row => row.sessionKey !== SAO_PAULO) })).toBeNull();
  });
});

describe('absentDriverNumbers', () => {
  it("lists the standings' drivers missing from the classification", () => {
    expect(
      absentDriverNumbers({ rows: drivers, raceSessionKey: SAO_PAULO, classification })
    ).toEqual([20, 3, 2]);
  });
});

describe('buildTeamStandings', () => {
  it('orders the teams with their changes and the colour of their drivers', () => {
    const rows = buildTeamStandings({ ...saoPaulo(teams), classification })!;

    expect(rows).toEqual([
      {
        team: 'Alpine',
        teamColour: '#000000',
        position: 6,
        previousPosition: 9,
        points: 49,
        previousPoints: 14,
        pointsGained: 35
      },
      expect.objectContaining({ team: 'Haas F1 Team', previousPosition: 6, position: 7 }),
      expect.objectContaining({ team: 'Williams', previousPosition: 8, position: 9 })
    ]);
  });

  it("falls back to the default colour for a team that isn't in the classification", () => {
    const rows = buildTeamStandings({ ...saoPaulo(teams), classification: [] })!;

    expect(rows.map(row => row.teamColour)).toEqual(Array(3).fill(FALLBACK_TEAM_COLOUR));
  });

  it('is null when OpenF1 has no rows for the race session yet', () => {
    expect(
      buildTeamStandings({ ...saoPaulo(teams), raceSessionKey: 1, classification })
    ).toBeNull();
  });
});
