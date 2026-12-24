// @vitest-environment node
import { Driver, Session, SessionResult } from '~/lib/openf1';
import { sprintRace, weekendRaces } from '~/lib/season';
import { buildSeason } from './buildSeason';

const session = (
  fields: Partial<Session> & Pick<Session, 'sessionKey' | 'meetingKey'>
): Session => ({
  sessionName: 'Race',
  circuitKey: 1,
  circuitShortName: 'Circuit',
  countryName: 'Country',
  countryCode: 'CTY',
  location: 'Town',
  startTime: 0,
  endTime: 0,
  gmtOffset: '00:00:00',
  isCancelled: false,
  ...fields
});

const hours = (n: number) => n * 60 * 60 * 1000;
const now = Date.parse('2026-12-02T12:00:00Z');

// Late 2026, out of calendar order as OpenF1 can return it
const sessions = [
  session({
    sessionKey: 11436,
    meetingKey: 1302,
    circuitShortName: 'Yas Marina Circuit',
    countryName: 'United Arab Emirates',
    location: 'Yas Marina',
    gmtOffset: '04:00:00',
    startTime: Date.parse('2026-12-06T13:00:00Z'),
    endTime: Date.parse('2026-12-06T15:00:00Z')
  }),
  session({
    sessionKey: 11261,
    meetingKey: 1282,
    location: 'Sakhir',
    isCancelled: true,
    startTime: Date.parse('2026-04-12T15:00:00Z'),
    endTime: Date.parse('2026-04-12T17:00:00Z')
  }),
  session({
    sessionKey: 11731,
    meetingKey: 1308,
    location: 'Kuala Lumpur',
    startTime: Date.parse('2026-10-04T07:00:00Z'),
    endTime: Date.parse('2026-10-04T09:00:00Z')
  }),
  session({
    sessionKey: 11428,
    meetingKey: 1301,
    circuitShortName: 'Lusail',
    countryName: 'Qatar',
    countryCode: 'QAT',
    location: 'Lusail',
    gmtOffset: '03:00:00',
    startTime: Date.parse('2026-11-29T16:00:00Z'),
    endTime: Date.parse('2026-11-29T18:00:00Z')
  }),
  // Ended 20 min before `now`, result already in: still pending
  session({
    sessionKey: 99,
    meetingKey: 99,
    startTime: now - hours(2.5),
    endTime: now - hours(1 / 3)
  })
];

const meetings = [
  { meetingKey: 1302, meetingName: 'Abu Dhabi Grand Prix' },
  { meetingKey: 1282, meetingName: 'Bahrain Grand Prix' },
  { meetingKey: 1308, meetingName: 'Bahrain Grand Prix' },
  { meetingKey: 1301, meetingName: 'Qatar Grand Prix' },
  { meetingKey: 99, meetingName: 'Test Grand Prix' }
].map(meeting => ({ ...meeting, location: '', countryName: '', circuitShortName: '' }));

const p1 = (sessionKey: number, driverNumber: number) =>
  ({ sessionKey, driverNumber, position: 1 }) as SessionResult;

const results = [p1(11428, 1), p1(99, 4)];

const drivers = [
  {
    sessionKey: 11428,
    driverNumber: 1,
    code: 'VER',
    fullName: 'Max VERSTAPPEN',
    teamColour: '#4781D7'
  } as Driver
];

describe('buildSeason', () => {
  const races = buildSeason({ year: 2026, sessions, meetings, results, drivers, now });

  it('orders races by start time and numbers rounds without cancelled ones', () => {
    expect(races.map(race => [race.sessionKey, race.round])).toEqual([
      [11261, null],
      [11731, 1],
      [11428, 2],
      [99, 3],
      [11436, 4]
    ]);
  });

  it('names races after their meeting and slugs them', () => {
    expect(races.map(race => [race.name, race.slug])).toEqual([
      ['Bahrain Grand Prix', null],
      ['Bahrain Grand Prix', 'bahrain'],
      ['Qatar Grand Prix', 'qatar'],
      ['Test Grand Prix', 'test'],
      ['Abu Dhabi Grand Prix', 'abu-dhabi']
    ]);
  });

  it('sets each status and the winner of finished races only', () => {
    expect(races.map(race => race.status)).toEqual([
      'cancelled',
      'pending',
      'finished',
      'pending',
      'upcoming'
    ]);
    expect(races[2].winner).toEqual({ code: 'VER', name: 'Max Verstappen', teamColour: '#4781D7' });
    expect(races[3].winner).toBeUndefined();
  });

  it('fills in times, place and local date', () => {
    expect(races[2]).toMatchObject({
      year: 2026,
      meetingKey: 1301,
      circuit: 'Lusail',
      country: 'Qatar',
      countryCode: 'QAT',
      startsAt: '2026-11-29T16:00:00.000Z',
      endsAt: '2026-11-29T18:00:00.000Z',
      gmtOffset: '03:00:00',
      localDate: '2026-11-29'
    });
  });
});

describe('a sprint weekend', () => {
  const weekend = (fields: Partial<Session>) =>
    session({
      sessionKey: 40,
      meetingKey: 4,
      startTime: now - hours(30),
      endTime: now - hours(28),
      ...fields
    });
  const saturday = { startTime: now - hours(54), endTime: now - hours(53) };
  const weekendSessions = [
    weekend({}),
    weekend({ sessionKey: 39, sessionName: 'Qualifying' }),
    weekend({ sessionKey: 38, sessionName: 'Sprint', ...saturday }),
    weekend({ sessionKey: 37, sessionName: 'Sprint Qualifying' })
  ];
  const build = (over: Partial<Parameters<typeof buildSeason>[0]> = {}) =>
    buildSeason({
      year: 2026,
      sessions: weekendSessions,
      meetings: [],
      results: [p1(38, 44)],
      drivers: [],
      now,
      ...over
    });

  it('is one race, with its sprint and the sessions that set each grid', () => {
    const races = build();

    expect(races).toHaveLength(1);
    expect(races[0]).toMatchObject({
      sessionKey: 40,
      qualifyingKey: 39,
      // No result for the Grand Prix yet, only for its sprint
      status: 'pending',
      sprint: {
        sessionKey: 38,
        qualifyingKey: 37,
        startsAt: '2026-11-30T06:00:00.000Z',
        status: 'finished',
        winner: { code: '44' }
      }
    });
    expect(races[0].winner).toBeUndefined();
  });

  it('stands on its own as a race, never with the Grand Prix winner', () => {
    const [race] = build({ results: [p1(40, 1)] });
    const sprint = sprintRace(race)!;

    expect(sprint).toMatchObject({ sessionKey: 38, status: 'pending', slug: race.slug });
    expect(sprint.winner).toBeUndefined();
    expect(weekendRaces(race).map(own => own.sessionKey)).toEqual([40, 38]);
  });

  it('lists its sessions in the order they are run, finished by the clock or with a winner', () => {
    const running = { startTime: now - hours(1), endTime: now - hours(0.2) };
    const [race] = build({
      sessions: [
        ...weekendSessions,
        weekend({ sessionKey: 36, sessionName: 'Practice 1', startTime: now - hours(60) }),
        weekend({ sessionKey: 35, sessionName: 'Practice 2', ...running }),
        weekend({ sessionKey: 34, sessionName: 'Practice 3', isCancelled: true }),
        weekend({ sessionKey: 33, sessionName: 'Day 1' })
      ]
    });
    expect(race.sessions.map(({ kind, status }) => [kind, status])).toEqual([
      ['practice-1', 'finished'],
      ['sprint', 'finished'],
      // Without a winner yet
      ['race', 'pending'],
      ['qualifying', 'finished'],
      ['sprint-qualifying', 'finished'],
      ['practice-2', 'pending']
    ]);
  });

  it('has no sprint when it was cancelled, or on another weekend', () => {
    const cancelled = weekendSessions.map(own =>
      own.sessionName === 'Sprint' ? { ...own, isCancelled: true } : own
    );
    expect(build({ sessions: cancelled })[0].sprint).toBeNull();
    const [plain] = build({ sessions: [weekend({})] });
    expect(plain).toMatchObject({ sprint: null, qualifyingKey: null });
    expect(weekendRaces(plain)).toEqual([plain]);
  });
});

describe('buildSeason edge cases', () => {
  const build = (overrides: {
    sessions: Session[];
    results: SessionResult[];
    drivers?: Driver[];
  }) => buildSeason({ year: 2026, meetings: [], drivers: [], now, ...overrides });
  const ended = session({
    sessionKey: 7,
    meetingKey: 7,
    countryName: 'Spain',
    startTime: now - hours(30),
    endTime: now - hours(28)
  });

  it('names a race after its country when OpenF1 has no meeting for it', () => {
    const [race] = build({ sessions: [ended], results: [] });
    expect(race).toMatchObject({ name: 'Spain Grand Prix', slug: 'spain' });
  });

  it('shows the winner by car number when the driver row is missing', () => {
    const [race] = build({ sessions: [ended], results: [p1(7, 44)] });
    expect(race.status).toBe('finished');
    expect(race.winner).toMatchObject({ code: '44', name: 'Car 44' });
    expect(race.winner?.teamColour).toEqual(expect.any(String));
  });

  it('gives a cancelled race no winner, status or round even if a P1 row exists', () => {
    const [race] = build({
      sessions: [{ ...ended, isCancelled: true }],
      results: [p1(7, 44)]
    });
    expect(race).toMatchObject({ status: 'cancelled', round: null, slug: null });
    expect(race.winner).toBeUndefined();
  });

  it('keeps a race that ended 4 h ago without a P1 row pending, with no winner', () => {
    const [race] = build({
      sessions: [{ ...ended, startTime: now - hours(6), endTime: now - hours(4) }],
      results: []
    });
    expect(race.status).toBe('pending');
    expect(race.winner).toBeUndefined();
  });

  it('numbers rounds by start time, not by the order OpenF1 lists them', () => {
    const second = session({ sessionKey: 8, meetingKey: 8, startTime: now - hours(100) });
    const races = build({ sessions: [ended, second], results: [] });
    expect(races.map(race => [race.sessionKey, race.round])).toEqual([
      [8, 1],
      [7, 2]
    ]);
  });
});
