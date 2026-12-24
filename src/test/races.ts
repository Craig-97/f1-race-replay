import { ClassificationRow, Race } from '~/lib/season';
import { CircuitOutline } from '~/lib/track';

/* A finished race; override fields for other statuses */
export const makeRace = (overrides: Partial<Race> = {}): Race => ({
  year: 2025,
  round: 24,
  slug: 'abu-dhabi',
  sessionKey: 9839,
  qualifyingKey: 9835,
  meetingKey: 1276,
  circuitKey: 70,
  name: 'Abu Dhabi Grand Prix',
  circuit: 'Yas Marina Circuit',
  country: 'United Arab Emirates',
  countryCode: 'UAE',
  startsAt: '2025-12-07T13:00:00Z',
  endsAt: '2025-12-07T15:00:00Z',
  gmtOffset: '04:00:00',
  localDate: '2025-12-07',
  status: 'finished',
  winner: { code: 'VER', name: 'Max Verstappen', teamColour: '#4781D7' },
  sprint: null,
  sessions: [],
  ...overrides
});

/* A square circuit, start/finish on the bottom edge heading right */
export const squareOutline: CircuitOutline = {
  name: 'Square',
  path: 'M100 400L400 400L400 100L100 100Z',
  viewBox: [0, 0, 1000, 500],
  start: [250, 400],
  startAngle: 0
};

/* A classification row; override what the test is about */
export const makeRow = (overrides: Partial<ClassificationRow> = {}): ClassificationRow => ({
  position: 1,
  driverNumber: 1,
  code: 'VER',
  name: 'Max Verstappen',
  surname: 'Verstappen',
  team: 'Red Bull Racing',
  teamColour: '#4781D7',
  laps: 58,
  points: 25,
  status: 'finished',
  duration: 5167.469,
  gapToLeader: null,
  grid: 1,
  photo: null,
  ...overrides
});

/* A short classification: winner, two gaps, a lapped car, then DNF, DNS and DSQ */
export const sampleClassification: ClassificationRow[] = [
  makeRow(),
  makeRow({
    position: 2,
    driverNumber: 81,
    code: 'PIA',
    name: 'Oscar Piastri',
    surname: 'Piastri',
    team: 'McLaren',
    teamColour: '#F47600',
    points: 18,
    duration: null,
    gapToLeader: 12.594
  }),
  makeRow({
    position: 3,
    driverNumber: 4,
    code: 'NOR',
    name: 'Lando Norris',
    surname: 'Norris',
    team: 'McLaren',
    teamColour: '#F47600',
    points: 15,
    duration: null,
    gapToLeader: 16.572
  }),
  makeRow({
    position: 4,
    driverNumber: 10,
    code: 'GAS',
    name: 'Pierre Gasly',
    surname: 'Gasly',
    team: 'Alpine',
    laps: 57,
    points: 12,
    duration: null,
    gapToLeader: { laps: 1 }
  }),
  makeRow({
    position: null,
    driverNumber: 23,
    code: 'ALB',
    status: 'dnf',
    laps: 35,
    points: 0,
    duration: null
  }),
  makeRow({
    position: null,
    driverNumber: 18,
    code: 'STR',
    status: 'dns',
    laps: 0,
    points: 0,
    duration: null
  }),
  makeRow({
    position: null,
    driverNumber: 27,
    code: 'HUL',
    status: 'dsq',
    laps: 58,
    points: 0,
    duration: null
  })
];
