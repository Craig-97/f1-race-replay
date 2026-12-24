import { SeasonDriver, SeasonStats } from '~/lib/season';

const driver = (overrides: Partial<SeasonDriver>): SeasonDriver => ({
  code: 'VER',
  name: 'Max Verstappen',
  surname: 'Verstappen',
  team: 'Red Bull Racing',
  teamColour: '#4781D7',
  photo: null,
  position: 1,
  points: 33,
  pointsByRound: [25, 33],
  wins: 1,
  podiums: 1,
  results: [
    { position: 1, status: 'finished', grid: 4, points: 25 },
    { position: null, status: 'dnf', grid: 2, points: 0 }
  ],
  sprints: [null, { position: 1, status: 'finished', grid: 1, points: 8 }],
  ...overrides
});

/* Two rounds, the second with a sprint; HAD missed the first */
export const sampleSeason: SeasonStats = {
  year: 2026,
  rounds: [
    {
      round: 1,
      slug: 'australian',
      name: 'Australian Grand Prix',
      countryCode: 'AUS',
      hasSprint: false
    },
    { round: 2, slug: 'chinese', name: 'Chinese Grand Prix', countryCode: 'CHN', hasSprint: true }
  ],
  drivers: [
    driver({}),
    driver({
      code: 'HAD',
      name: 'Isack Hadjar',
      surname: 'Hadjar',
      position: 2,
      points: 25,
      pointsByRound: [null, 25],
      results: [null, { position: 1, status: 'finished', grid: 1, points: 25 }],
      sprints: [null, null]
    })
  ],
  teams: [
    {
      team: 'Red Bull Racing',
      teamColour: '#4781D7',
      position: 1,
      points: 58,
      pointsByRound: [25, 58],
      wins: 2
    }
  ]
};
