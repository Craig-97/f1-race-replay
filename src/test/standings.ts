import { DriverStandingRow, RaceStandings, TeamStandingRow } from '~/lib/season';

/* A driver's standing; override what the test is about */
export const makeDriverStanding = (
  overrides: Partial<DriverStandingRow> = {}
): DriverStandingRow => ({
  position: 1,
  previousPosition: 1,
  points: 393,
  previousPoints: 362,
  pointsGained: 31,
  driverNumber: 1,
  code: 'VER',
  name: 'Max Verstappen',
  surname: 'Verstappen',
  team: 'Red Bull Racing',
  teamColour: '#4781D7',
  raced: true,
  ...overrides
});

const makeTeamStanding = (overrides: Partial<TeamStandingRow>): TeamStandingRow => ({
  position: 1,
  previousPosition: 1,
  points: 593,
  previousPoints: 566,
  pointsGained: 27,
  team: 'McLaren',
  teamColour: '#F47600',
  ...overrides
});

/* A sprint weekend: places gained and lost, no change, a new driver and an absent one */
export const sampleStandings: RaceStandings = {
  round: 21,
  previousRound: 20,
  includesSprint: true,
  drivers: [
    makeDriverStanding(),
    makeDriverStanding({
      position: 2,
      previousPosition: 4,
      points: 26,
      pointsGained: 17,
      driverNumber: 10,
      code: 'GAS',
      name: 'Pierre Gasly',
      surname: 'Gasly'
    }),
    makeDriverStanding({
      position: 3,
      previousPosition: 2,
      points: 12.5,
      pointsGained: 0.5,
      driverNumber: 31,
      code: 'OCO',
      name: 'Esteban Ocon',
      surname: 'Ocon'
    }),
    makeDriverStanding({
      position: 4,
      previousPosition: null,
      points: 0,
      previousPoints: null,
      pointsGained: 0,
      driverNumber: 50,
      code: 'BEA',
      name: 'Oliver Bearman',
      surname: 'Bearman'
    }),
    makeDriverStanding({
      position: null,
      previousPosition: 5,
      points: 0,
      pointsGained: 0,
      driverNumber: 2,
      code: 'SAR',
      name: 'Logan Sargeant',
      surname: 'Sargeant',
      raced: false
    })
  ],
  teams: [
    makeTeamStanding({}),
    makeTeamStanding({
      position: 2,
      previousPosition: 3,
      points: 557,
      pointsGained: 0,
      team: 'Ferrari',
      teamColour: '#ED1131'
    })
  ]
};
