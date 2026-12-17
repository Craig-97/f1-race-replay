// @vitest-environment node
import fs from 'node:fs';
import { OpenF1Error } from '~/lib/openf1/error';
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

/* One race a season at circuit 7, each ending in early July; session keys are the years */
const raceOf = (year: number) => {
  const endTime = Date.parse(`${year}-07-06T15:00:00Z`);
  return {
    sessionKey: year,
    meetingKey: year,
    circuitKey: 7,
    circuitShortName: 'Spa-Francorchamps',
    countryName: 'Belgium',
    countryCode: 'BEL',
    location: 'Spa',
    startTime: endTime - 2 * 60 * 60 * 1000,
    endTime,
    gmtOffset: '02:00:00',
    isCancelled: false
  };
};

/* What OpenF1 has for each season's race: a track (bump in metres reshapes a corner) or a fault */
let tracks: Record<number, { bump: number } | 'no-laps' | 'down'> = {};

/* A circle of 800 m radius, sampled over a 90 s lap starting at `startTime` (decimetres) */
const lapSamples = (startTime: number, bump: number) =>
  Array.from({ length: SAMPLES + 1 }, (_, index) => {
    const angle = (index / SAMPLES) * 2 * Math.PI;
    const stretch = 300 / 800;
    const r = 800 + (angle < stretch ? bump * Math.sin((angle / stretch) * Math.PI) : 0);
    return {
      driverNumber: 1,
      time: startTime + (index / SAMPLES) * LAP_S * 1000,
      x: r * Math.cos(angle) * 10,
      y: r * Math.sin(angle) * 10,
      z: 0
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
  tracks = { 2023: { bump: 0 }, 2024: { bump: 0 }, 2025: { bump: 0 }, 2026: { bump: 0 } };
  vi.mocked(getSessions).mockImplementation(async ({ year }) => [raceOf(year!)]);
  vi.mocked(getSessionResults).mockImplementation(async ({ sessionKey }) =>
    [sessionKey ?? []].flat().map(key => ({
      sessionKey: key,
      position: 1,
      driverNumber: 1,
      laps: 44,
      points: 25,
      dnf: false,
      dns: false,
      dsq: false,
      duration: 5000,
      gapToLeader: 0
    }))
  );
  vi.mocked(getLaps).mockImplementation(async ({ sessionKey }) => {
    const track = tracks[sessionKey];
    if (track === 'down') throw new OpenF1Error('OpenF1 responded 503 for laps', { status: 503 });
    if (track === 'no-laps') return [];
    return [
      {
        sessionKey,
        driverNumber: 1,
        lapNumber: 10,
        startTime: raceOf(sessionKey).startTime + 600_000,
        duration: LAP_S,
        isPitOutLap: false,
        sectors: [null, null, null]
      }
    ] as unknown as Awaited<ReturnType<typeof getLaps>>;
  });
  vi.mocked(getLocation).mockImplementation(async ({ sessionKey }) => {
    const track = tracks[sessionKey] as { bump: number };
    return lapSamples(raceOf(sessionKey).startTime + 600_000, track.bump);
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
    tracks[2023] = 'no-laps';
    tracks[2025] = 'no-laps';

    expect((await runScript())['7'].map(({ from }) => from)).toEqual([2024]);
    expect(process.exitCode).toBeUndefined();
  });

  // Skipping it would move or lose a layout boundary for good
  it('keeps a circuit’s previous layouts when OpenF1 fails on a season, and exits non-zero', async () => {
    tracks[2025] = 'down';
    const previous = { 7: [layout(2023, 'M0 0L1 1Z'), layout(2025, 'M0 0L2 2Z')] };

    expect((await runScript(previous))['7']).toEqual(previous[7]);
    expect(process.exitCode).toBe(1);
  });

  it('keeps a circuit’s previous layouts when no season can be drawn', async () => {
    tracks = { 2023: 'no-laps', 2024: 'no-laps', 2025: 'no-laps', 2026: 'no-laps' };
    const previous = { 7: [layout(2023, 'M0 0L1 1Z')] };

    expect((await runScript(previous))['7']).toEqual(previous[7]);
    expect(process.exitCode).toBe(1);
  });
});
