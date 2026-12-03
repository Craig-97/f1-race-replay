import { Race } from '~/lib/season';
import { CircuitOutline } from '~/lib/track';

/* A finished race; override fields for other statuses */
export const makeRace = (overrides: Partial<Race> = {}): Race => ({
  year: 2025,
  round: 24,
  slug: 'abu-dhabi',
  sessionKey: 9839,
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
