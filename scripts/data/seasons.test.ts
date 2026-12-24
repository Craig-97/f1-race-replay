// @vitest-environment node
import fs from 'node:fs';
import { Session } from '~/lib/openf1';
import { Race } from '~/lib/season';
import {
  getDrivers,
  getMeetings,
  getSessionResults,
  getSessions
} from '../../src/lib/openf1/getters';

/*
 * QA: the seasons script (`npm run data:seasons`) run against mocked OpenF1 and a mocked file
 * system: which years it writes, and what it keeps from the file it replaces.
 */
vi.mock('node:fs', () => {
  const fsMock = { existsSync: vi.fn(), readFileSync: vi.fn(), writeFileSync: vi.fn() };
  return { default: fsMock, ...fsMock };
});
vi.mock('../../src/lib/openf1/getters', () => ({
  getSessions: vi.fn(),
  getMeetings: vi.fn(),
  getSessionResults: vi.fn(),
  getDrivers: vi.fn()
}));

const hours = (n: number) => n * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-17T12:00:00Z');

const session = (
  sessionKey: number,
  { endTime, isCancelled = false }: { endTime: number; isCancelled?: boolean }
): Session => ({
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
  isCancelled
});

/* OpenF1 by year: its race sessions and the keys with a P1 result; a year missing here fails */
let openf1: Record<number, { sessions: Session[]; winners: number[] }> = {};

/* A previous file's entry: only its year matters to these tests */
const previousRace = (year: number) => ({ year, sessionKey: year, slug: `old-${year}` }) as Race;

const runScript = async (previous?: Record<string, Race[]>) => {
  vi.mocked(fs.existsSync).mockReturnValue(previous !== undefined);
  vi.mocked(fs.readFileSync).mockReturnValue(JSON.stringify(previous ?? {}));
  vi.resetModules();
  // A variable path: the script is .mts, run here as it is by tsx
  const script = './seasons.mts';
  await import(/* @vite-ignore */ script);
  const [[, json]] = vi.mocked(fs.writeFileSync).mock.calls;
  return JSON.parse(json as string) as Record<string, Race[]>;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  openf1 = {
    // Final: one race finished long ago, one cancelled
    2023: {
      sessions: [
        session(7953, { endTime: Date.parse('2023-03-05T17:00:00Z') }),
        session(7954, { endTime: Date.parse('2023-04-16T17:00:00Z'), isCancelled: true })
      ],
      winners: [7953]
    },
    // Not final: a race that ended but never got a result (pending)
    2025: {
      sessions: [session(9839, { endTime: Date.parse('2025-12-07T15:00:00Z') })],
      winners: []
    },
    // The current season, not over: its last race is still to come
    2026: {
      sessions: [
        session(11428, { endTime: Date.parse('2026-11-29T18:00:00Z') }),
        session(11436, { endTime: Date.parse('2026-12-20T15:00:00Z') })
      ],
      winners: [11428]
    }
  };
  vi.mocked(getSessions).mockImplementation(async ({ year }) => {
    const season = year === undefined ? undefined : openf1[year];
    if (!season) throw new Error(`OpenF1 responded 503 for ${year}`);
    return season.sessions;
  });
  vi.mocked(getMeetings).mockImplementation(async ({ year }) =>
    (year === undefined ? [] : (openf1[year]?.sessions ?? [])).map(s => ({
      meetingKey: s.meetingKey,
      meetingName: `Race ${s.sessionKey} Grand Prix`,
      location: s.location,
      countryName: s.countryName,
      circuitShortName: s.circuitShortName
    }))
  );
  vi.mocked(getSessionResults).mockImplementation(async ({ sessionKey }) =>
    [sessionKey ?? []]
      .flat()
      .filter(key => Object.values(openf1).some(season => season.winners.includes(key)))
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
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

describe('scripts/data/seasons.mts', () => {
  it('asks OpenF1 only for the years from 2023 to the current UTC year', async () => {
    await runScript();

    expect(
      vi
        .mocked(getSessions)
        .mock.calls.map(([{ year }]) => year)
        .toSorted()
    ).toEqual([2023, 2024, 2025, 2026]);
  });

  it('leaves the current season out while a race is still to come', async () => {
    const written = await runScript();

    expect(Object.keys(written)).not.toContain('2026');
  });

  it('writes the current season once its last race’s result is final (3 days after)', async () => {
    const lastEnd = Date.parse('2026-12-06T15:00:00Z');
    openf1[2026].sessions[1] = session(11436, { endTime: lastEnd });
    openf1[2026].winners.push(11436);

    vi.setSystemTime(lastEnd + hours(72) - 1);
    expect(Object.keys(await runScript())).not.toContain('2026');

    vi.mocked(fs.writeFileSync).mockClear();
    vi.setSystemTime(lastEnd + hours(72));
    expect((await runScript())['2026'].map(race => race.status)).toEqual(['finished', 'finished']);
  });

  it('writes a final season (finished and cancelled races) and leaves a pending one out', async () => {
    const written = await runScript();

    expect(Object.keys(written)).toEqual(['2023']);
    expect(written['2023'].map(race => race.status)).toEqual(['finished', 'cancelled']);
    expect(written['2023'][0]).toMatchObject({ year: 2023, round: 1, sessionKey: 7953 });
  });

  it('keeps the previous entry for a year it couldn’t build, and exits non-zero', async () => {
    const written = await runScript({ 2024: [previousRace(2024)] });

    expect(written['2024']).toEqual([previousRace(2024)]);
    expect(Object.keys(written)).toEqual(['2023', '2024']);
    expect(process.exitCode).toBe(1);
  });

  it('replaces a previous entry with the season it built', async () => {
    openf1[2024] = { sessions: [], winners: [] };
    const written = await runScript({ 2023: [previousRace(2023)] });

    expect(written['2023'].map(race => race.sessionKey)).toEqual([7953, 7954]);
    expect(process.exitCode).toBeUndefined();
  });

  // Spec: "A season that isn't final yet is left out (and so read from OpenF1)"; AC4: "writes only
  // years ... whose races are all finished or cancelled with a final result"
  it('does not write a season that is no longer final, even if the file had it', async () => {
    openf1[2024] = { sessions: [], winners: [] };
    const written = await runScript({ 2025: [previousRace(2025)] });

    expect(Object.keys(written)).not.toContain('2025');
  });

  it('never writes a season with no races', async () => {
    openf1[2024] = { sessions: [], winners: [] };
    const written = await runScript();

    expect(Object.keys(written)).not.toContain('2024');
  });
});
