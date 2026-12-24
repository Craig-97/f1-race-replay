// @vitest-environment node
import { Driver, DriverStanding, SessionResult } from '~/lib/openf1';
import { buildSeasonStats } from './buildSeasonStats';
import { makeRace } from '~/test/races';

/* Two rounds; the second has a sprint. BEA drives car 38 in round 1 and car 50 in round 2 */
const sprint = {
  sessionKey: 21,
  qualifyingKey: 20,
  startsAt: '2024-04-06T10:00:00Z',
  endsAt: '2024-04-06T11:00:00Z',
  localDate: '2024-04-06',
  status: 'finished' as const
};
const races = [
  makeRace({ round: 1, slug: 'one', sessionKey: 10, qualifyingKey: 9, meetingKey: 1 }),
  makeRace({ round: 2, slug: 'two', sessionKey: 22, qualifyingKey: 19, meetingKey: 2, sprint })
];

const driver = (
  sessionKey: number,
  { driverNumber, code, teamName }: Pick<Driver, 'driverNumber' | 'code' | 'teamName'>
): Driver => ({
  meetingKey: 1,
  sessionKey,
  driverNumber,
  code,
  fullName: `Some ${code}`,
  lastName: code,
  teamName,
  teamColour: '#112233',
  photo: null
});
const result = (
  sessionKey: number,
  fields: Pick<SessionResult, 'driverNumber' | 'position' | 'points'> & { dnf?: boolean }
): SessionResult => ({
  sessionKey,
  laps: 50,
  dnf: false,
  dns: false,
  dsq: false,
  duration: null,
  qualifyingTimes: null,
  gapToLeader: null,
  ...fields
});
const standing = (
  sessionKey: number,
  { driverNumber, points, position }: { driverNumber: number; points: number; position: number }
): DriverStanding => ({
  meetingKey: sessionKey < 20 ? 1 : 2,
  sessionKey,
  driverNumber,
  positionStart: null,
  positionCurrent: position,
  pointsStart: 0,
  pointsCurrent: points
});

const season: Parameters<typeof buildSeasonStats>[0] = {
  year: 2024,
  races,
  drivers: [
    driver(22, { driverNumber: 50, code: 'BEA', teamName: 'Haas' }),
    driver(10, { driverNumber: 38, code: 'BEA', teamName: 'Ferrari' }),
    ...[10, 21, 22].map(key => driver(key, { driverNumber: 1, code: 'VER', teamName: 'Red Bull' }))
  ],
  results: [
    result(10, { driverNumber: 38, position: 1, points: 25 }),
    result(10, { driverNumber: 1, position: null, points: 0, dnf: true }),
    result(21, { driverNumber: 1, position: 1, points: 8 }),
    result(22, { driverNumber: 1, position: 1, points: 25 }),
    result(22, { driverNumber: 50, position: 4, points: 12 })
  ],
  grids: [
    { sessionKey: 9, driverNumber: 38, position: 11 },
    { sessionKey: 20, driverNumber: 1, position: 2 }
  ],
  driverStandings: [
    standing(10, { driverNumber: 38, points: 25, position: 1 }),
    standing(10, { driverNumber: 1, points: 0, position: 2 }),
    // After the sprint: only the race counts as the round's end
    standing(21, { driverNumber: 1, points: 8, position: 2 }),
    standing(22, { driverNumber: 50, points: 37, position: 1 }),
    standing(22, { driverNumber: 1, points: 33, position: 2 })
  ],
  teamStandings: [
    { ...standing(10, { driverNumber: 0, points: 25, position: 1 }), teamName: 'Ferrari' },
    { ...standing(22, { driverNumber: 0, points: 25, position: 2 }), teamName: 'Ferrari' },
    { ...standing(22, { driverNumber: 0, points: 33, position: 1 }), teamName: 'Red Bull' }
  ]
};
const stats = buildSeasonStats(season);

describe('buildSeasonStats', () => {
  it('lists drivers in championship order with their points after each round', () => {
    expect(stats.drivers.map(own => [own.position, own.code, own.pointsByRound])).toEqual([
      [1, 'BEA', [25, 37]],
      [2, 'VER', [0, 33]]
    ]);
    expect(stats.rounds.map(round => round.hasSprint)).toEqual([false, true]);
  });

  it('keeps a driver who changed car number and team as one, with the latest team', () => {
    expect(stats.drivers[0]).toMatchObject({
      team: 'Haas',
      wins: 1,
      podiums: 1,
      results: [
        { position: 1, grid: 11 },
        { position: 4, grid: null }
      ]
    });
  });

  it("keeps sprints apart: they don't count as wins", () => {
    expect(stats.drivers[1]).toMatchObject({
      wins: 1,
      podiums: 1,
      results: [{ position: null, status: 'dnf' }, { position: 1 }],
      sprints: [null, { position: 1, grid: 2, points: 8 }]
    });
  });

  it('gives each win to the team the winner drove for that day', () => {
    expect(stats.teams.map(team => [team.team, team.wins, team.pointsByRound])).toEqual([
      ['Red Bull', 1, [null, 33]],
      ['Ferrari', 1, [25, 25]]
    ]);
  });

  const pointsWith = (row: Partial<(typeof season.results)[number]>, gained: number) => {
    const { drivers } = buildSeasonStats({
      ...season,
      results: [result(22, { driverNumber: 1, points: 0, position: 2, ...row })],
      driverStandings: [
        { ...standing(22, { driverNumber: 1, points: 30, position: 1 }), pointsStart: 30 - gained }
      ]
    });
    return drivers[0].results[1]?.points;
  };

  // Saudi Arabia and the United States 2023
  it('works out the points of a scorer that the results lack', () => {
    expect(pointsWith({}, 15)).toBe(18);
    // The fastest lap's point too
    expect(pointsWith({}, 19)).toBe(19);
  });

  // Belgium 2024 and Las Vegas 2025: the championship rows still count what they lost
  it('gives none to a disqualified car or one outside the points', () => {
    expect(pointsWith({ position: null, dsq: true }, 25)).toBe(0);
    expect(pointsWith({ position: 11 }, 5)).toBe(0);
  });
});
