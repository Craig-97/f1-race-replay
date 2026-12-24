// @vitest-environment node
import fs from 'node:fs';
import { OpenF1Error } from '~/lib/openf1/error';
import { LocationSample } from '~/lib/openf1/schemas';
import { CircuitLayout } from '~/lib/track';
import { getLaps, getLocation, getSessionResults, getSessions } from '../../src/lib/openf1/getters';

/*
 * The circuits script (`npm run data:circuits`) run against mocked OpenF1 and a mocked file
 * system: which layouts it writes, which seasons it skips, and what it keeps on failure.
 */
vi.mock('node:fs', () => {
  const fsMock = { existsSync: vi.fn(), readFileSync: vi.fn(), writeFileSync: vi.fn() };
  return { default: fsMock, ...fsMock };
});
vi.mock('../../src/lib/openf1/getters', () => ({
  getSessions: vi.fn(),
  getSessionResults: vi.fn(),
  getLaps: vi.fn(),
  getLocation: vi.fn()
}));

const NOW = Date.parse('2026-12-17T12:00:00Z');
const LAP_S = 90;
const SAMPLES = 400;

/*
 * Two races a season, each ending in early July: at circuit 7 (session key: the year) and at
 * circuit 9 (the year + 10000)
 */
const AUSTIN = 10000;
const raceOf = (sessionKey: number) => {
  const year = sessionKey % AUSTIN;
  const endTime = year === justRaced ? NOW - 60 * 60 * 1000 : Date.parse(`${year}-07-06T15:00:00Z`);
  return {
    sessionKey,
    sessionName: 'Race',
    meetingKey: sessionKey,
    circuitKey: sessionKey >= AUSTIN ? 9 : 7,
    circuitShortName: sessionKey >= AUSTIN ? 'Austin' : 'Spa-Francorchamps',
    countryName: 'Belgium',
    countryCode: 'BEL',
    location: 'Spa',
    startTime: endTime - 2 * 60 * 60 * 1000,
    endTime,
    gmtOffset: '02:00:00',
    isCancelled: false
  };
};

/*
 * What OpenF1 has for a race (by session key; unlisted: the plain track). A track (bump in metres
 * reshapes a corner); laps with none timed (data that can't be drawn); an empty answer for laps or
 * location (OpenF1's 404, which the client turns into []); or a 503.
 */
type Track = { bump: number } | 'untimed' | 'no-laps' | 'no-location' | 'down';
let tracks: Record<number, Track> = {};
const trackOf = (sessionKey: number): Track => tracks[sessionKey] ?? { bump: 0 };
let sessionsDown: number[] = [];
let resultsDown: number[] = [];
/* A season whose races ended an hour ago, instead of in July */
let justRaced: number | undefined;

/* A circle of 800 m radius, sampled over a 90 s lap starting at `startTime` (decimetres) */
const lapSamples = (startTime: number, bump: number) =>
  Array.from({ length: SAMPLES + 1 }, (_, index): LocationSample => {
    const angle = (index / SAMPLES) * 2 * Math.PI;
    const stretch = 300 / 800;
    const r = 800 + (angle < stretch ? bump * Math.sin((angle / stretch) * Math.PI) : 0);
    return {
      driverNumber: 1,
      time: startTime + (index / SAMPLES) * LAP_S * 1000,
      x: r * Math.cos(angle) * 10,
      y: r * Math.sin(angle) * 10
    };
  });

const layout = (from: number, path: string): CircuitLayout => ({
  from,
  name: 'Spa',
  path,
  viewBox: [0, 0, 1000, 600],
  start: [0, 0],
  startAngle: 0
});

const runScript = async (previous?: Record<string, CircuitLayout[]>) => {
  vi.mocked(fs.existsSync).mockReturnValue(previous !== undefined);
  vi.mocked(fs.readFileSync).mockReturnValue(JSON.stringify(previous ?? {}));
  vi.resetModules();
  // A variable path: the script is .mts, run here as it is by tsx
  const script = './circuits.mts';
  await import(/* @vite-ignore */ script);
  const [[, json]] = vi.mocked(fs.writeFileSync).mock.calls;
  return JSON.parse(json as string) as Record<string, CircuitLayout[]>;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  tracks = {};
  sessionsDown = [];
  resultsDown = [];
  justRaced = undefined;
  vi.mocked(getSessions).mockImplementation(async ({ year }) =>
    sessionsDown.includes(year!) ? [] : [raceOf(year!), raceOf(year! + AUSTIN)]
  );
  vi.mocked(getSessionResults).mockImplementation(async ({ sessionKey }) =>
    [sessionKey ?? []]
      .flat()
      .filter(key => !resultsDown.includes(key % AUSTIN))
      .map(key => ({
        sessionKey: key,
        position: 1,
        driverNumber: 1,
        laps: 44,
        points: 25,
        dnf: false,
        dns: false,
        dsq: false,
        duration: 5000,
        qualifyingTimes: null,
        gapToLeader: 0
      }))
  );
  vi.mocked(getLaps).mockImplementation(async ({ sessionKey }) => {
    const track = trackOf(sessionKey);
    if (track === 'down') throw new OpenF1Error('OpenF1 responded 503 for laps', { status: 503 });
    if (track === 'no-laps') return [];
    const timed = track !== 'untimed';
    return [
      {
        sessionKey,
        driverNumber: 1,
        lapNumber: 10,
        startTime: raceOf(sessionKey).startTime + 600_000,
        duration: timed ? LAP_S : null,
        isPitOutLap: false,
        sectors: [null, null, null]
      }
    ] as unknown as Awaited<ReturnType<typeof getLaps>>;
  });
  vi.mocked(getLocation).mockImplementation(async ({ sessionKey }) => {
    const track = trackOf(sessionKey);
    if (track === 'no-location') return [];
    return lapSamples(raceOf(sessionKey).startTime + 600_000, (track as { bump: number }).bump);
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

describe('scripts/data/circuits.mts', () => {
  it('writes one layout for a track that never changed, from its first season', async () => {
    const written = await runScript();

    expect(written['7'].map(({ from }) => from)).toEqual([2023]);
    expect(process.exitCode).toBeUndefined();
  });

  it('starts a new layout from the season the track was reshaped', async () => {
    tracks[2025] = { bump: 60 };
    tracks[2026] = { bump: 60 };

    expect((await runScript())['7'].map(({ from }) => from)).toEqual([2023, 2025]);
  });

  it('skips a season whose data can’t be drawn, and the layout before covers it', async () => {
    tracks[2023] = 'untimed';
    tracks[2025] = 'untimed';

    expect((await runScript())['7'].map(({ from }) => from)).toEqual([2024]);
    expect(process.exitCode).toBeUndefined();
  });

  // Skipping it would move or lose a layout boundary for good
  it('keeps a circuit’s previous layouts when OpenF1 fails on a season, and exits non-zero', async () => {
    tracks[2025] = 'down';
    const previous = { 7: [layout(2023, 'M0 0L1 1Z'), layout(2025, 'M0 0L2 2Z')] };

    const written = await runScript(previous);
    expect(written['7']).toEqual(previous[7]);
    // The other circuit is still written
    expect(written['9'].map(({ from, name }) => [from, name])).toEqual([[2023, 'Austin']]);
    expect(process.exitCode).toBe(1);
  });

  // OpenF1 answers 404 "No results found." for data it hasn't got, which the client turns into []
  it.each(['no-laps', 'no-location'] as const)(
    'treats %s for a finished race as OpenF1 failing, not as data to skip',
    async fault => {
      tracks[2025] = fault;
      // 2025 starts no layout here, so only this check (not the dropped-start one) can catch it
      const previous = { 7: [layout(2023, 'M0 0L1 1Z')] };

      expect((await runScript(previous))['7']).toEqual(previous[7]);
      expect(process.exitCode).toBe(1);
    }
  );

  it('keeps the previous layouts rather than drop a layout start the file has', async () => {
    // OpenF1 now draws 2025 like 2023 (say, the race's data changed): the 2025 start would go
    const previous = { 7: [layout(2023, 'M0 0L1 1Z'), layout(2025, 'M0 0L2 2Z')] };

    expect((await runScript(previous))['7']).toEqual(previous[7]);
    expect(process.exitCode).toBe(1);
  });

  it('writes nothing when OpenF1 has no race sessions for a season', async () => {
    sessionsDown = [2024];

    await expect(runScript()).rejects.toThrow('OpenF1 has no race sessions for 2024');
    expect(fs.writeFileSync).not.toHaveBeenCalled();
  });

  it('writes nothing when OpenF1 has no results for a season’s races', async () => {
    resultsDown = [2024];

    await expect(runScript()).rejects.toThrow('OpenF1 has no results for 2024');
    expect(fs.writeFileSync).not.toHaveBeenCalled();
  });

  it('keeps a circuit’s previous layouts when no season can be drawn', async () => {
    tracks = { 2023: 'untimed', 2024: 'untimed', 2025: 'untimed', 2026: 'untimed' };
    const previous = { 7: [layout(2023, 'M0 0L1 1Z')] };

    expect((await runScript(previous))['7']).toEqual(previous[7]);
    expect(process.exitCode).toBe(1);
  });

  // OpenF1 has nothing for a season until it publishes its races, weeks into January
  it('runs as normal while the current season has no races yet', async () => {
    sessionsDown = [2026];

    const written = await runScript();
    expect(written['7'].map(({ from }) => from)).toEqual([2023]);
    expect(process.exitCode).toBeUndefined();
  });

  it('runs as normal when races that ended within the day have no results yet', async () => {
    justRaced = 2026;
    resultsDown = [2026];

    const written = await runScript();
    expect(written['7'].map(({ from }) => from)).toEqual([2023]);
    expect(process.exitCode).toBeUndefined();
  });
});
