// @vitest-environment node
import { cacheLife, cacheTag } from 'next/cache';
import { getDrivers, getMeetings, getSessionResults, getSessions, Session } from '~/lib/openf1';
import { recordOpenF1Attempt } from '~/lib/openf1/usage';
import { Race } from '~/lib/season';
import { getFinishedSeason } from './finishedSeasons';
import {
  getLatestRace,
  getLatestSprint,
  getRace,
  getRaceBySessionKey,
  getReplaySession,
  getSeason,
  getSeasonYears
} from './season';
import { makeRace } from '~/test/races';

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
// No committed seasons unless a test adds one, so OpenF1's mocked seasons are read
vi.mock('./finishedSeasons', () => ({ getFinishedSeason: vi.fn() }));
vi.mock('~/lib/openf1', async importOriginal => ({
  ...(await importOriginal<object>()),
  getSessions: vi.fn(),
  getMeetings: vi.fn(),
  getSessionResults: vi.fn(),
  getDrivers: vi.fn()
}));

const hours = (n: number) => n * 60 * 60 * 1000;
const now = Date.parse('2026-12-02T12:00:00Z');
// Abu Dhabi's date_end
const abuDhabiEnd = Date.parse('2026-12-06T15:00:00Z');
// Exactly 3 days after race 11428 ended, when its result can no longer change: a season read then
// is final, but a lookup built on a cached season waits until a day later (`afterCachedFinal`)
const afterFinal = Date.parse('2026-12-02T18:00:00Z');
const afterCachedFinal = Date.parse('2026-12-03T18:00:00Z');

const race = (sessionKey: number, endTime: number): Session => ({
  sessionKey,
  meetingKey: sessionKey,
  circuitKey: 1,
  sessionName: 'Race',
  circuitShortName: 'Circuit',
  countryName: 'Country',
  countryCode: 'CTY',
  location: `Town ${sessionKey}`,
  startTime: endTime - hours(2),
  endTime,
  gmtOffset: '00:00:00',
  isCancelled: false
});

/* OpenF1 by year: sessions, and the session keys that have a P1 result */
const seasons: Record<number, { sessions: Session[]; winners: number[] }> = {
  2025: {
    sessions: [
      race(9850, Date.parse('2025-11-30T18:00:00Z')),
      race(9839, Date.parse('2025-12-07T15:00:00Z'))
    ],
    winners: [9850, 9839]
  },
  2026: {
    sessions: [
      race(11428, Date.parse('2026-11-29T18:00:00Z')),
      // Ended 2 days ago, but OpenF1 has no result yet
      race(11430, now - hours(48)),
      race(11436, abuDhabiEnd)
    ],
    winners: [11428]
  }
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  vi.clearAllMocks();
  vi.mocked(getSessions).mockImplementation(async ({ year }) => seasons[year]?.sessions ?? []);
  vi.mocked(getMeetings).mockImplementation(async ({ year }) =>
    (seasons[year]?.sessions ?? []).map(s => ({
      meetingKey: s.meetingKey,
      meetingName: `Race ${s.sessionKey} Grand Prix`,
      location: s.location,
      countryName: s.countryName,
      circuitShortName: s.circuitShortName
    }))
  );
  vi.mocked(getSessionResults).mockImplementation(async ({ sessionKey }) =>
    [sessionKey]
      .flat()
      .filter(key => Object.values(seasons).some(season => season.winners.includes(key)))
      .map(key => ({
        sessionKey: key,
        position: 1,
        driverNumber: 1,
        laps: 58,
        points: 25,
        dnf: false,
        dns: false,
        dsq: false,
        duration: 5000,
        qualifyingTimes: null,
        gapToLeader: 0
      }))
  );
  vi.mocked(getDrivers).mockResolvedValue([]);
  vi.mocked(getFinishedSeason).mockReturnValue(undefined);
});

/* A committed 2024 season with one finished race */
const committed2024: Race[] = [
  {
    year: 2024,
    round: 1,
    slug: 'bahrain',
    sessions: [],
    sessionKey: 9472,
    qualifyingKey: 9468,
    sprint: null,
    meetingKey: 1229,
    circuitKey: 63,
    name: 'Bahrain Grand Prix',
    circuit: 'Sakhir',
    country: 'Bahrain',
    countryCode: 'BRN',
    startsAt: '2024-03-02T15:00:00.000Z',
    endsAt: '2024-03-02T17:00:00.000Z',
    gmtOffset: '03:00:00',
    localDate: '2024-03-02',
    status: 'finished',
    winner: { code: 'VER', name: 'Max Verstappen', teamColour: '#3671C6' }
  }
];
const commit2024 = () =>
  vi
    .mocked(getFinishedSeason)
    .mockImplementation(year => (year === 2024 ? committed2024 : undefined));

afterEach(() => {
  vi.useRealTimers();
});

describe('getSeason', () => {
  it('reads a committed season without asking OpenF1 or caching it', async () => {
    commit2024();

    await expect(getSeason(2024)).resolves.toBe(committed2024);
    expect(getSessions).not.toHaveBeenCalled();
    expect(cacheLife).not.toHaveBeenCalled();
  });

  it('still asks OpenF1 for a year the committed data doesn’t have', async () => {
    commit2024();

    await getSeason(2026);
    expect(getSessions).toHaveBeenCalledWith({ year: 2026 });
  });

  it('asks for P1 results and drivers of ended races only', async () => {
    await getSeason(2026);

    expect(getSessions).toHaveBeenCalledWith({ year: 2026 });
    expect(getSessionResults).toHaveBeenCalledWith({ sessionKey: [11428, 11430], position: 1 });
    expect(getDrivers).toHaveBeenCalledWith({ sessionKey: [11428, 11430] });
  });

  it('caches a live season for hours, tagged by year', async () => {
    const races = await getSeason(2026);

    expect(races.map(r => r.status)).toEqual(['finished', 'pending', 'upcoming']);
    expect(cacheLife).toHaveBeenCalledWith('hours');
    expect(cacheTag).toHaveBeenCalledWith('season-2026');
  });

  it('rechecks a season after a minute while a race is waiting to count as finished', async () => {
    vi.setSystemTime(abuDhabiEnd + hours(0.25));

    const races = await getSeason(2026);

    expect(races.at(-1)?.status).toBe('pending');
    expect(cacheLife).toHaveBeenCalledWith('minutes');
  });

  it('marks a race finished 30 minutes after it ends, once it has a result', async () => {
    vi.setSystemTime(abuDhabiEnd + hours(0.5));
    seasons[2026].winners.push(11436);

    try {
      expect((await getSeason(2026)).at(-1)?.status).toBe('finished');
    } finally {
      seasons[2026].winners.pop();
    }
  });

  it('caches a season for good once every race is finished or cancelled', async () => {
    await getSeason(2025);

    expect(cacheLife).toHaveBeenCalledWith('max');
  });

  it('keeps a finished season for hours while its last winner may still change', async () => {
    // A day after the 2025 finale: every race has a winner, but a penalty could change the last
    vi.setSystemTime(Date.parse('2025-12-08T15:00:00Z'));

    const races = await getSeason(2025);

    expect(races.every(r => r.status === 'finished')).toBe(true);
    expect(cacheLife).toHaveBeenCalledWith('hours');
    expect(cacheLife).not.toHaveBeenCalledWith('max');
  });

  it('returns no races without asking OpenF1 for years outside 2023 to now', async () => {
    await expect(getSeason(2022)).resolves.toEqual([]);
    await expect(getSeason(2027)).resolves.toEqual([]);
    expect(getSessions).not.toHaveBeenCalled();
    expect(cacheLife).toHaveBeenCalledWith('hours');
  });

  it('logs the OpenF1 requests of a refill as its own season line', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const sessions = vi.mocked(getSessions).getMockImplementation()!;
    vi.mocked(getSessions).mockImplementationOnce(async filter => {
      recordOpenF1Attempt({ endpoint: 'sessions', attempt: 0, status: 200, bytes: 100 });
      return sessions(filter);
    });

    try {
      await getSeason(2026);
      const lines = (log.mock.calls as unknown[][])
        .filter(([label]) => label === 'OpenF1 usage')
        .map(([, line]) => JSON.parse(line as string));
      expect(lines).toEqual([
        expect.objectContaining({ scope: 'season', key: 2026, outcome: 'ok', requests: 1 })
      ]);
    } finally {
      log.mockRestore();
    }
  });
});

describe('getSeasonYears', () => {
  it('lists 2023 to the current year, keeping years with races', async () => {
    await expect(getSeasonYears()).resolves.toEqual([2025, 2026]);
    expect(cacheLife).toHaveBeenCalledWith('days');
  });
});

describe('getLatestRace', () => {
  it('skips a race without a result and picks the latest finished one', async () => {
    await expect(getLatestRace()).resolves.toMatchObject({ sessionKey: 11428, slug: 'race-11428' });
    expect(cacheLife).toHaveBeenCalledWith('hours');
    expect(cacheTag).toHaveBeenCalledWith('latest-race');
  });

  it('rechecks after a minute while a race is settling, then picks it once finished', async () => {
    vi.setSystemTime(abuDhabiEnd + hours(0.25));
    await expect(getLatestRace()).resolves.toMatchObject({ sessionKey: 11428 });
    expect(cacheLife).toHaveBeenLastCalledWith('minutes');

    vi.setSystemTime(abuDhabiEnd + hours(0.5));
    seasons[2026].winners.push(11436);
    try {
      await expect(getLatestRace()).resolves.toMatchObject({ sessionKey: 11436 });
      expect(cacheLife).toHaveBeenLastCalledWith('hours');
    } finally {
      seasons[2026].winners.pop();
    }
  });

  it('falls back to last season before this season has a finished race', async () => {
    vi.setSystemTime(Date.parse('2026-01-15T12:00:00Z'));

    await expect(getLatestRace()).resolves.toMatchObject({ sessionKey: 9839, year: 2025 });
  });
});

describe('getLatestSprint', () => {
  const sprint = (status: 'finished' | 'upcoming') => ({
    sessionKey: 9000,
    qualifyingKey: null,
    startsAt: '2025-10-18T17:00:00Z',
    endsAt: '2025-10-18T18:00:00Z',
    localDate: '2025-10-18',
    status
  });

  it('is the last Grand Prix weekend whose sprint has finished, last season’s if need be', async () => {
    vi.mocked(getFinishedSeason).mockImplementation(year => {
      const races: Partial<Record<number, Race[]>> = {
        2025: [
          makeRace({ slug: 'austin', sprint: sprint('finished') }),
          makeRace({ slug: 'qatar', sprint: sprint('finished') }),
          makeRace({ slug: 'abu-dhabi' })
        ],
        2026: [makeRace({ slug: 'chinese', sprint: sprint('upcoming') })]
      };
      return races[year];
    });

    expect((await getLatestSprint())?.slug).toBe('qatar');
    vi.mocked(getFinishedSeason).mockReset();
  });

  it('is null without one', async () => {
    expect(await getLatestSprint()).toBeNull();
  });
});

describe('getRace', () => {
  it('finds a finished race by slug and caches it for good once its winner is final', async () => {
    vi.setSystemTime(afterCachedFinal);

    await expect(getRace(2026, 'race-11428')).resolves.toMatchObject({ status: 'finished' });
    expect(cacheLife).toHaveBeenLastCalledWith('max');
  });

  it('is not kept for good while its sprint has no result', async () => {
    vi.setSystemTime(afterCachedFinal);
    const sprint = { status: 'pending', endsAt: '2025-11-01T00:00:00Z' } as Race['sprint'];
    vi.mocked(getFinishedSeason).mockReturnValue([makeRace({ slug: 'sprint-weekend', sprint })]);

    await getRace(2026, 'sprint-weekend');
    expect(cacheLife).not.toHaveBeenLastCalledWith('max');
    vi.mocked(getFinishedSeason).mockReset();
  });

  it('waits a day past the 3 days, for the cached season to be final too', async () => {
    vi.setSystemTime(afterFinal);

    await getRace(2026, 'race-11428');
    expect(cacheLife).toHaveBeenLastCalledWith('hours');
  });

  it('caches a finished race for hours while its winner may change', async () => {
    await expect(getRace(2026, 'race-11428')).resolves.toMatchObject({ status: 'finished' });
    expect(cacheLife).toHaveBeenLastCalledWith('hours');
  });

  it('caches a race that can still change for hours', async () => {
    await expect(getRace(2026, 'race-11436')).resolves.toMatchObject({ status: 'upcoming' });
    expect(cacheLife).toHaveBeenLastCalledWith('hours');
  });

  it('rechecks a settling race after a minute', async () => {
    vi.setSystemTime(abuDhabiEnd + hours(0.25));

    await expect(getRace(2026, 'race-11436')).resolves.toMatchObject({ status: 'pending' });
    expect(cacheLife).toHaveBeenLastCalledWith('minutes');
  });

  // Practice 1 is on: a season copied before it says `upcoming`, one read now says `pending`
  it.each(['upcoming', 'pending'] as const)(
    'rechecks a race and its season after a minute while a practice runs, its copy %s',
    async status => {
      const practice = {
        ...race(11440, now + hours(0.5)),
        startTime: now - hours(0.5),
        meetingKey: 11436,
        sessionName: 'Practice 1'
      };
      vi.mocked(getSessions).mockResolvedValue([practice, race(11436, abuDhabiEnd)]);
      if (status === 'upcoming') {
        vi.setSystemTime(now - hours(2));
        const copy = await getSeason(2026);
        expect(cacheLife).toHaveBeenLastCalledWith('hours');
        expect(copy[0].sessions[0].status).toBe('upcoming');
        vi.mocked(getFinishedSeason).mockReturnValueOnce(copy);
        vi.setSystemTime(now);
      }
      await getRace(2026, 'race-11436');
      expect(vi.mocked(cacheLife).mock.calls.at(-1)).toEqual(['minutes']);
      if (status === 'pending') expect(cacheLife).not.toHaveBeenCalledWith('hours');
    }
  );

  it('is null for an unknown slug', async () => {
    await expect(getRace(2026, 'nowhere')).resolves.toBeNull();
  });
});

describe('getReplaySession', () => {
  const session = (kind: 'qualifying' | 'sprint-qualifying', sessionKey: number) => ({
    kind,
    sessionKey,
    startsAt: '2024-03-01T16:00:00.000Z',
    endsAt: '2024-03-01T17:00:00.000Z',
    status: 'finished' as const
  });

  it('finds qualifying and sprint qualifying, which aren’t races', async () => {
    vi.mocked(getFinishedSeason).mockImplementation(year =>
      year === 2024
        ? [
            {
              ...committed2024[0],
              sessions: [session('qualifying', 9468), session('sprint-qualifying', 9460)]
            }
          ]
        : undefined
    );

    await expect(getReplaySession(9468)).resolves.toMatchObject({
      kind: 'qualifying',
      race: { name: 'Bahrain Grand Prix Qualifying', endsAt: '2024-03-01T17:00:00.000Z' }
    });
    await expect(getReplaySession(9460)).resolves.toMatchObject({ kind: 'sprint-qualifying' });
    await expect(getReplaySession(9472)).resolves.toMatchObject({ kind: 'race' });
    await expect(getRaceBySessionKey(9468)).resolves.toBeNull();
  });
});

describe('getRaceBySessionKey', () => {
  it('finds a race in this season without asking about older ones', async () => {
    await expect(getRaceBySessionKey(11428)).resolves.toMatchObject({
      year: 2026,
      slug: 'race-11428'
    });
    expect(getSessions).toHaveBeenCalledTimes(1);
    // Its winner may still change: a disqualification would reach the replay within hours
    expect(cacheLife).toHaveBeenLastCalledWith('hours');
    expect(cacheTag).toHaveBeenCalledWith('season-2026');
  });

  it('keeps a finished race for good once its winner is final in the cached season', async () => {
    vi.setSystemTime(afterFinal);
    await getRaceBySessionKey(11428);
    expect(cacheLife).toHaveBeenLastCalledWith('hours');

    vi.setSystemTime(afterCachedFinal);
    await getRaceBySessionKey(11428);
    expect(cacheLife).toHaveBeenLastCalledWith('max');
  });

  it('keeps an older season’s finished race for good', async () => {
    await expect(getRaceBySessionKey(9850)).resolves.toMatchObject({ year: 2025 });
    expect(cacheLife).toHaveBeenLastCalledWith('max');
  });

  it('rechecks a race that isn’t finished after a minute', async () => {
    await expect(getRaceBySessionKey(11430)).resolves.toMatchObject({ status: 'pending' });
    expect(cacheLife).toHaveBeenLastCalledWith('minutes');
  });

  it('finds a committed race without asking OpenF1 for any season', async () => {
    commit2024();

    await expect(getRaceBySessionKey(9472)).resolves.toMatchObject({ year: 2024, slug: 'bahrain' });
    expect(getSessions).not.toHaveBeenCalled();
    expect(cacheLife).toHaveBeenLastCalledWith('max');
  });

  it('searches committed seasons first, then the rest newest first', async () => {
    commit2024();

    await expect(getRaceBySessionKey(99)).resolves.toBeNull();
    expect(getFinishedSeason).toHaveBeenCalledWith(2024);
    expect(vi.mocked(getSessions).mock.calls.map(([{ year }]) => year)).toEqual([2026, 2025, 2023]);
  });

  it('is null for an unknown key, searching only 2023 to now', async () => {
    await expect(getRaceBySessionKey(99)).resolves.toBeNull();
    expect(vi.mocked(getSessions).mock.calls.map(([{ year }]) => year)).toEqual([
      2026, 2025, 2024, 2023
    ]);
    expect(cacheLife).toHaveBeenLastCalledWith('minutes');
  });
});
