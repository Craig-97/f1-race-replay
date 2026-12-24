// @vitest-environment node
import { cacheLife } from 'next/cache';
import { Driver, getDrivers, getSessionResults, SessionResult } from '~/lib/openf1';
import { WeekendSession } from '~/lib/season';
import { getWeekendResults } from './weekendResults';

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('~/lib/openf1', async importOriginal => ({
  ...(await importOriginal<object>()),
  getDrivers: vi.fn(),
  getSessionResults: vi.fn()
}));

const HOUR = 3_600_000;
const NOW = Date.parse('2026-03-14T12:00:00Z');
const at = (hours: number) => new Date(NOW + hours * HOUR).toISOString();

const session = (fields: Partial<WeekendSession>): WeekendSession => ({
  kind: 'practice-1',
  sessionKey: 1,
  startsAt: at(-30),
  endsAt: at(-29),
  status: 'finished',
  ...fields
});
const result = (fields: Partial<SessionResult>): SessionResult => ({
  sessionKey: 1,
  driverNumber: 1,
  position: 1,
  laps: 20,
  points: 0,
  duration: 92,
  gapToLeader: null,
  qualifyingTimes: null,
  dnf: false,
  dns: false,
  dsq: false,
  ...fields
});
const driver = (sessionKey: number, driverNumber: number) =>
  ({
    meetingKey: 1,
    sessionKey,
    driverNumber,
    code: `D${driverNumber}`,
    fullName: `Driver ${driverNumber}`,
    lastName: null,
    teamName: 'Team',
    teamColour: '#ffffff',
    photo: null
  }) as Driver;

const weekend = (endsIn: number, sessions = [session({})]) =>
  getWeekendResults({ sessionKey: 9, endsAt: at(endsIn), sessions });
const life = () => vi.mocked(cacheLife).mock.calls;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  vi.clearAllMocks();
  vi.mocked(getDrivers).mockResolvedValue([driver(1, 1), driver(1, 2), driver(2, 1)]);
  vi.mocked(getSessionResults).mockResolvedValue([result({})]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getWeekendResults', () => {
  it('asks for every session that has been run at once, and only for those without a page of data', async () => {
    vi.mocked(getSessionResults).mockResolvedValue([
      result({}),
      result({ sessionKey: 2, duration: null, qualifyingTimes: [93, 92, 91] })
    ]);
    const results = await weekend(24, [
      session({}),
      session({ kind: 'sprint-qualifying', sessionKey: 2 }),
      session({ kind: 'sprint', sessionKey: 3 }),
      session({ kind: 'practice-2', sessionKey: 4, status: 'upcoming' })
    ]);
    expect(getSessionResults).toHaveBeenCalledExactlyOnceWith({ sessionKey: [1, 2] });
    expect(getDrivers).toHaveBeenCalledExactlyOnceWith({ sessionKey: [1, 2] });
    expect(Object.keys(results)).toEqual(['practice-1', 'sprint-qualifying']);
    expect(results['sprint-qualifying']?.[0].times).toEqual([93, 92, 91]);
  });

  it('orders practice by time, with gaps, and drivers without a time last', async () => {
    vi.mocked(getSessionResults).mockResolvedValue([
      result({ driverNumber: 3, position: 3, duration: null, laps: 2 }),
      result({ driverNumber: 2, position: 2, duration: 92.5554 }),
      result({})
    ]);
    const rows = (await weekend(24))['practice-1']!;
    expect(rows.map(({ code, time, gap }) => [code, time, gap])).toEqual([
      ['D1', 92, null],
      ['D2', 92.5554, 0.555],
      ['3', null, null]
    ]);
  });

  // 2025 Canada, Practice 2: Stroll was 19th without a time
  it('leaves out a leader’s time that OpenF1 repeats for a driver far down the order', async () => {
    vi.mocked(getSessionResults).mockResolvedValue([
      result({ driverNumber: 18, position: 3, laps: 2 }),
      result({ driverNumber: 2, position: 2, duration: 92.5 }),
      result({})
    ]);
    const rows = (await weekend(24))['practice-1']!;
    expect(rows.map(({ code, time, gap }) => [code, time, gap])).toEqual([
      ['D1', 92, null],
      ['D2', 92.5, 0.5],
      ['18', null, null]
    ]);
  });

  it('asks nothing before a session has been run', async () => {
    expect(await weekend(24, [session({ status: 'upcoming' })])).toEqual({});
    expect(getSessionResults).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: 'the race is still to come',
      endsIn: 24,
      sessionEnds: -29,
      rows: [result({})],
      expected: 'hours'
    },
    {
      name: 'the race is final',
      endsIn: -100,
      sessionEnds: -150,
      rows: [result({})],
      expected: 'max'
    },
    {
      name: 'a session just run has no result',
      endsIn: 24,
      sessionEnds: -1,
      rows: [],
      expected: 'minutes'
    },
    {
      name: 'one is missing for good',
      endsIn: -100,
      sessionEnds: -150,
      rows: [],
      expected: 'weeks'
    }
  ])('is kept for $expected when $name', async ({ endsIn, sessionEnds, rows, expected }) => {
    vi.mocked(getSessionResults).mockResolvedValue(rows);
    await weekend(endsIn, [session({ endsAt: at(sessionEnds) })]);
    expect(life()).toEqual([[expected]]);
  });
});
