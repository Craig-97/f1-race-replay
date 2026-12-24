// @vitest-environment node
/*
 * Edge cases around data too thin to build from: such races end as a cached "can't be replayed"
 * answer; everything else that goes wrong in the same steps still ends as an uncached failure.
 */
import { cacheLife } from 'next/cache';
import { connection } from 'next/server';
import { MissingDataError } from '~/lib/errors';
import { openf1Fetch } from '~/lib/openf1/client';
import { NotReplayableError, replayWindow } from '~/lib/replay';
import { buildOutline } from '~/lib/track';
import { assembleTimeline } from './assembleTimeline';
import { getReplayTimeline } from './replay';
import { getReplaySession } from './season';
import { at, laps, location, positions } from '~/test/fixtures/replayRace';
import {
  answerFromRace,
  finishedRace,
  getReplayResponse,
  RACE_ROWS,
  SESSION_KEY,
  SESSION_START
} from '~/test/replayRaceOpenF1';

// The shared getters' own lifetimes are tested in raceData.test.ts
vi.mock('./raceData', async () => (await import('~/test/raceData')).raceDataPassThrough());
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('next/server', () => ({ connection: vi.fn() }));
vi.mock('~/lib/openf1/client', () => ({ openf1Fetch: vi.fn() }));
vi.mock('./season', () => ({ getReplaySession: vi.fn(), getLatestRace: vi.fn() }));
// The real helpers, unless a test swaps one for a step that throws something else
vi.mock('~/lib/replay', async importOriginal => {
  const actual = await importOriginal<{ replayWindow: typeof replayWindow }>();
  return { ...actual, replayWindow: vi.fn(actual.replayWindow) };
});
vi.mock('~/lib/track', async importOriginal => {
  const actual = await importOriginal<{ buildOutline: typeof buildOutline }>();
  return { ...actual, buildOutline: vi.fn(actual.buildOutline) };
});

const assemble = () =>
  assembleTimeline({
    sessionKey: SESSION_KEY,
    sessionStart: SESSION_START,
    circuitKey: 9999,
    gmtOffset: '04:00:00',
    settling: false
  }).catch((thrown: unknown) => thrown);

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.mocked(getReplaySession).mockResolvedValue({ kind: 'race', race: finishedRace });
});

afterEach(() => vi.restoreAllMocks());

describe('MissingDataError', () => {
  it('is an Error carrying the problem as its message', () => {
    const error = new MissingDataError('no timed laps');

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('MissingDataError');
    expect(error.message).toBe('no timed laps');
  });
});

describe('replayWindow at the edges', () => {
  it('finds lights out from the first position change when no lap is numbered 1', () => {
    const window = replayWindow({
      laps: laps.filter(lap => lap.lapNumber !== 1),
      positions,
      raceControl: [],
      sessionStart: SESSION_START
    });

    // The fixture's first change after the start is at 45 s
    expect(window.lightsOut).toBe(at(45));
  });

  it('does not count a position change exactly at the session start', () => {
    expect(() =>
      replayWindow({
        laps: laps.filter(lap => lap.lapNumber !== 1),
        positions: positions.map(change => ({ ...change, time: SESSION_START })),
        raceControl: [],
        sessionStart: SESSION_START
      })
    ).toThrow(new MissingDataError('no lap or position data to find lights out'));
  });

  it('throws MissingDataError for no laps at all', () => {
    expect(() =>
      replayWindow({ laps: [], positions, raceControl: [], sessionStart: SESSION_START })
    ).toThrow(MissingDataError);
  });
});

describe('buildOutline at the edges', () => {
  const lap = laps.find(l => l.driverNumber === 1 && l.lapNumber === 2)!;
  const inLap = location.filter(
    s =>
      s.driverNumber === 1 &&
      s.time >= lap.startTime! &&
      s.time <= lap.startTime! + lap.duration! * 1000
  );

  it('refuses a stale lap of 19 points, each repeated in a row', () => {
    // 19 points, each sent many times in a row
    const stale = inLap.map((sample, index) => ({
      ...sample,
      ...inLap[Math.floor((index * 19) / inLap.length)],
      time: sample.time
    }));

    expect(() =>
      buildOutline(stale, { startTime: lap.startTime!, duration: lap.duration! })
    ).toThrow(new MissingDataError('too few location samples for an outline (19)'));
  });

  it('builds from exactly 20 samples', () => {
    const step = Math.floor(inLap.length / 20);
    const twenty = Array.from({ length: 20 }, (_, index) => inLap[index * step]);

    expect(() =>
      buildOutline(twenty, { startTime: lap.startTime!, duration: lap.duration! })
    ).not.toThrow();
  });
});

describe('a race whose laps have none numbered 1 and no position change after the start', () => {
  const rows = { laps: laps.filter(lap => lap.lapNumber !== 1), position: [] };

  it('is not replayable, logged as not built', async () => {
    answerFromRace({ rows });
    const error = await assemble();

    expect(error).toBeInstanceOf(NotReplayableError);
    expect((error as NotReplayableError).problems).toEqual([
      'no lap or position data to find lights out'
    ]);
    expect(console.warn).toHaveBeenCalledWith(
      `Replay ${SESSION_KEY} not built: no lap or position data to find lights out`
    );
  });

  it('answers 409 unavailable, kept for weeks (an old race)', async () => {
    answerFromRace({ rows });
    const response = await getReplayResponse();

    expect(response.status).toBe(409);
    expect((await response.json()).reason).toBe('unavailable');
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('weeks');
    expect(connection).not.toHaveBeenCalled();
  });
});

describe('a race whose laps have start times but no durations, with position data', () => {
  it('answers 409 unavailable for no timed laps, without asking OpenF1 for location', async () => {
    answerFromRace({ rows: { laps: laps.map(lap => ({ ...lap, duration: null })) } });

    expect(await getReplayTimeline(SESSION_KEY)).toMatchObject({
      ok: false,
      reason: 'unavailable'
    });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('weeks');
    expect(vi.mocked(openf1Fetch).mock.calls.map(([endpoint]) => endpoint)).not.toContain(
      'location'
    );
  });
});

describe('a race with stale location (samples repeated)', () => {
  it('is unavailable, not failed', async () => {
    // Every car's position only changes every 5 s
    const stale = location.map(sample => {
      const anchor = location.find(
        s =>
          s.driverNumber === sample.driverNumber &&
          Math.floor((s.time - at(-12)) / 5000) === Math.floor((sample.time - at(-12)) / 5000)
      )!;
      return { ...sample, x: anchor.x, y: anchor.y };
    });
    answerFromRace({ samples: stale });

    expect(await getReplayTimeline(SESSION_KEY)).toMatchObject({
      ok: false,
      reason: 'unavailable'
    });
    expect(cacheLife).toHaveBeenCalledExactlyOnceWith('weeks');
    expect(console.error).not.toHaveBeenCalled();
  });
});

describe('other errors from the same steps', () => {
  it('passes a plain error from replayWindow through unchanged', async () => {
    const bug = new Error('a bug');
    vi.mocked(replayWindow).mockImplementationOnce(() => {
      throw bug;
    });
    answerFromRace();

    expect(await assemble()).toBe(bug);
  });

  it('passes a plain error from buildOutline through unchanged, and the race fails uncached', async () => {
    const bug = new RangeError('a bug');
    const fail = () => {
      throw bug;
    };
    // Once for assembleTimeline, once for the route
    vi.mocked(buildOutline).mockImplementationOnce(fail).mockImplementationOnce(fail);
    answerFromRace();

    expect(await assemble()).toBe(bug);
    const response = await getReplayResponse();
    expect(response.status).toBe(503);
    expect((await response.json()).reason).toBe('failed');
    expect(cacheLife).not.toHaveBeenCalled();
    expect(connection).toHaveBeenCalled();
  });

  it('fails uncached when OpenF1 fails on the location request after the window', async () => {
    vi.mocked(openf1Fetch).mockImplementation(((endpoint: string) =>
      endpoint === 'location'
        ? Promise.reject(new Error('OpenF1 responded 503'))
        : Promise.resolve(RACE_ROWS[endpoint])) as typeof openf1Fetch);

    expect(await getReplayTimeline(SESSION_KEY)).toEqual({ ok: false, reason: 'failed' });
    expect(cacheLife).not.toHaveBeenCalled();
  });

  it('fails uncached when OpenF1 fails on laps', async () => {
    vi.mocked(openf1Fetch).mockImplementation(((endpoint: string) =>
      endpoint === 'laps'
        ? Promise.reject(new Error('OpenF1 responded 429'))
        : Promise.resolve(RACE_ROWS[endpoint])) as typeof openf1Fetch);

    const response = await getReplayResponse();
    expect(response.status).toBe(503);
    expect(cacheLife).not.toHaveBeenCalled();
  });
});
