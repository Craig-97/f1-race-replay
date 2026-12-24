// @vitest-environment node
import { notFound } from 'next/navigation';
import { Comparison, measureOpenF1Usage, OpenF1Error } from '~/lib/openf1';
import { openf1Fetch } from '~/lib/openf1/client';
import { currentOpenF1Fill } from '~/lib/openf1/usage';
import { NotReplayableError, REPLAY_VERSION } from '~/lib/replay';
import { assembleTimeline } from './assembleTimeline';
import { getRaceDrivers, getRaceLaps, getRaceResultRows, getRaceStints } from './raceData';
import {
  at,
  drivers,
  LAP_LENGTH,
  intervals,
  laps,
  location,
  overtakes,
  pits,
  positions,
  raceControl,
  radio,
  results,
  stints,
  weather
} from '~/test/fixtures/replayRace';
import { THIN_RACES } from '~/test/fixtures/thinRaces';

// The shared getters' own lifetimes are tested in raceData.test.ts
vi.mock('./raceData', async () => (await import('~/test/raceData')).raceDataPassThrough());
/* A shared getter's failure arrives wrapped by `rethrowFresh`, with OpenF1's error as its cause */
const expectOpenF1Failure = async (build: Promise<unknown>) => {
  const error = (await build.catch((thrown: unknown) => thrown)) as Error;
  expect(`${error.message} ${(error.cause as Error | undefined)?.message}`).toContain('503');
};

vi.mock('~/lib/openf1/client', () => ({ openf1Fetch: vi.fn() }));

// The race's three cars plus 19 entrants with no laps or results: a 22-car field
const field = [
  ...drivers,
  ...Array.from({ length: 19 }, (_, index) => ({
    ...drivers[0],
    driverNumber: 10 + index,
    code: `X${index}`
  }))
];

const ROWS: Record<string, unknown[]> = {
  drivers: field,
  laps,
  position: positions,
  intervals,
  stints,
  pit: pits,
  race_control: raceControl,
  session_result: results,
  weather,
  team_radio: radio,
  overtakes
};

/* OpenF1 answering from the synthetic race; location honours the driver and time filters */
const answer = (endpoint: string, params: Record<string, unknown> = {}) => {
  if (endpoint !== 'location') return Promise.resolve(ROWS[endpoint]);
  const wanted = [params.driver_number].flat();
  const { gte, lte } = params.date as Comparison;
  return Promise.resolve(
    location.filter(
      sample =>
        wanted.includes(sample.driverNumber) &&
        sample.time >= Number(gte) &&
        sample.time <= Number(lte)
    )
  );
};

describe('assembleTimeline', () => {
  beforeEach(() => {
    vi.mocked(openf1Fetch).mockReset();
    vi.mocked(openf1Fetch).mockImplementation(answer as typeof openf1Fetch);
  });

  it('makes 16 OpenF1 requests for a 22-car race, weather included', async () => {
    const { timeline, missing } = await assembleTimeline({
      sessionKey: 1,
      sessionStart: at(-3600),
      circuitKey: 9999,
      gmtOffset: '04:00:00',
      settling: false
    });
    const endpoints = vi.mocked(openf1Fetch).mock.calls.map(([endpoint]) => endpoint);

    expect(endpoints).toHaveLength(16);
    expect(endpoints.filter(endpoint => endpoint === 'location')).toHaveLength(5);
    expect(new Set(endpoints.filter(endpoint => endpoint !== 'location'))).toEqual(
      new Set(Object.keys(ROWS))
    );
    expect(vi.mocked(openf1Fetch)).toHaveBeenCalledWith('weather', { session_key: 1 });
    expect(missing).toEqual([]);
    expect(timeline.version).toBe(REPLAY_VERSION);
    expect(timeline.weather).toHaveLength(2);
    expect(timeline.sectors[1]).toHaveLength(9);
  });

  it('makes the same 16 requests while the race is settling, weather included', async () => {
    const { timeline, missing } = await assembleTimeline({
      sessionKey: 1,
      sessionStart: at(-3600),
      circuitKey: 9999,
      gmtOffset: '04:00:00',
      settling: true
    });
    const endpoints = vi.mocked(openf1Fetch).mock.calls.map(([endpoint]) => endpoint);

    expect(endpoints).toHaveLength(16);
    expect(endpoints.filter(endpoint => endpoint === 'location')).toHaveLength(5);
    expect(vi.mocked(openf1Fetch)).toHaveBeenCalledWith('weather', { session_key: 1 });
    expect(timeline.weather).toHaveLength(2);
    expect(missing).toEqual([]);
  });

  it('reads drivers, laps, stints and results through the shared getters', async () => {
    const shared = [getRaceDrivers, getRaceLaps, getRaceStints, getRaceResultRows];
    const build = (settling: boolean) =>
      assembleTimeline({
        sessionKey: 1,
        sessionStart: at(-3600),
        circuitKey: 9999,
        gmtOffset: '04:00:00',
        settling
      });

    await build(false);
    for (const get of shared) expect(get).toHaveBeenLastCalledWith({ sessionKey: 1, final: true });

    // A settling race reads the short-lived entries, never the ones kept for good
    await build(true);
    for (const get of shared) expect(get).toHaveBeenLastCalledWith({ sessionKey: 1, final: false });
  });

  it('builds a race with no weather, settling or not', async () => {
    const noWeather = (endpoint: string, params?: Record<string, unknown>) =>
      endpoint === 'weather' ? Promise.resolve([]) : answer(endpoint, params);
    vi.mocked(openf1Fetch).mockImplementation(noWeather as typeof openf1Fetch);
    const build = (settling: boolean) =>
      assembleTimeline({
        sessionKey: 1,
        sessionStart: at(-3600),
        circuitKey: 9999,
        gmtOffset: '04:00:00',
        settling
      });

    for (const settling of [true, false]) {
      const { timeline, missing } = await build(settling);
      expect(timeline.weather).toEqual([]);
      expect(missing).toEqual([]);
    }
  });

  describe('when an optional request fails', () => {
    const failing = (...endpoints: string[]) => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      vi.mocked(openf1Fetch).mockImplementation(((
        endpoint: string,
        params?: Record<string, unknown>
      ) =>
        endpoints.includes(endpoint)
          ? Promise.reject(new Error('OpenF1 responded 503'))
          : answer(endpoint, params)) as typeof openf1Fetch);
    };
    const build = () =>
      assembleTimeline({
        sessionKey: 1,
        sessionStart: at(-3600),
        circuitKey: 9999,
        gmtOffset: '04:00:00',
        settling: false
      });

    afterEach(() => vi.restoreAllMocks());

    it('builds without weather and says so', async () => {
      failing('weather');
      const { timeline, missing } = await build();

      expect(timeline.weather).toEqual([]);
      expect(timeline.sectors[1]).toHaveLength(9);
      expect(missing).toEqual(['weather']);
    });

    it('builds without pit stops and says so', async () => {
      failing('pit');
      const { timeline, missing } = await build();

      expect(timeline.weather).toHaveLength(2);
      expect(timeline.sectors[1]).toHaveLength(9);
      expect(missing).toEqual(['pit stops']);
    });

    it('builds without both', async () => {
      failing('pit', 'weather');

      expect((await build()).missing).toEqual(['pit stops', 'weather']);
    });

    it('still fails when a required request fails', async () => {
      failing('laps');

      await expectOpenF1Failure(build());
    });

    // QA: the timeline itself holds no pit stops, where a clean build has the fixture's one
    it('leaves the pit stops out of the timeline', async () => {
      expect((await build()).timeline.pits).toHaveLength(1);

      failing('pit');
      expect((await build()).timeline.pits).toEqual([]);
    });

    // QA: every request other than weather and pit stops stays required
    it.each([
      'drivers',
      'laps',
      'position',
      'intervals',
      'stints',
      'race_control',
      'session_result',
      'location'
    ])('still fails when %s fails, even with weather and pit stops failing too', async endpoint => {
      failing(endpoint, 'weather', 'pit');

      await expectOpenF1Failure(build());
    });

    // QA: a settling race is built without weather too, and says so
    it('builds a settling race without weather', async () => {
      failing('weather');
      const { timeline, missing } = await assembleTimeline({
        sessionKey: 1,
        sessionStart: at(-3600),
        circuitKey: 9999,
        gmtOffset: '04:00:00',
        settling: true
      });

      expect(timeline.weather).toEqual([]);
      expect(missing).toEqual(['weather']);
    });

    // The warning names the session, what was left out and why, so a permanent failure shows
    it('warns with what was left out and the error behind it', async () => {
      failing('pit', 'weather');
      await build();

      for (const name of ['pit stops', 'weather']) {
        expect(console.warn).toHaveBeenCalledWith(
          `Replay 1: ${name} left out of the build`,
          expect.objectContaining({ message: 'OpenF1 responded 503' })
        );
      }
    });

    describe('inside a fill', () => {
      const fill = (retryBudget: number) =>
        measureOpenF1Usage(build, { scope: 'timeline', key: 1, retryBudget });

      it('runs weather and pit stops outside the fill’s retry budget, the rest inside it', async () => {
        // Whether each request could take a retry from a fill with none left
        const mayRetry = new Map<string, boolean | undefined>();
        vi.mocked(openf1Fetch).mockImplementation(((
          endpoint: string,
          params?: Record<string, unknown>
        ) => {
          mayRetry.set(endpoint, currentOpenF1Fill()?.takeRetry());
          return answer(endpoint, params);
        }) as typeof openf1Fetch);

        await fill(0);

        expect(mayRetry.get('weather')).toBe(true);
        expect(mayRetry.get('pit')).toBe(true);
        // Drivers, laps, stints and results are the shared getters' own fills
        for (const endpoint of ['position', 'intervals', 'race_control', 'location']) {
          expect(mayRetry.get(endpoint)).toBe(false);
        }
      });

      /* `failingRequired` rejects at once; weather and pit stops reject only when the fill ends */
      const cancelledWithTheFill = (failingRequired: string) => {
        vi.mocked(openf1Fetch).mockImplementation(((
          endpoint: string,
          params?: Record<string, unknown>
        ) => {
          if (endpoint === failingRequired)
            return Promise.reject(new OpenF1Error('OpenF1 responded 503', { status: 503 }));
          if (endpoint !== 'weather' && endpoint !== 'pit') return answer(endpoint, params);
          const signal = currentOpenF1Fill()?.signal;
          return new Promise((_resolve, reject) =>
            signal?.addEventListener('abort', () =>
              reject(new OpenF1Error('OpenF1 request cancelled', { cause: signal.reason }))
            )
          );
        }) as typeof openf1Fetch);
      };

      it('doesn’t say weather or pit stops were left out when the failed build cancelled them', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        vi.spyOn(console, 'log').mockImplementation(() => undefined);
        cancelledWithTheFill('position');

        await expect(fill(12)).rejects.toThrow(/503/);
        // Let the cancelled requests settle
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(warn).not.toHaveBeenCalledWith(
          expect.stringMatching(/left out of the build/),
          expect.anything()
        );
      });

      it('still says so when one fails while the fill runs', async () => {
        vi.spyOn(console, 'log').mockImplementation(() => undefined);
        failing('weather');

        expect((await fill(12)).missing).toEqual(['weather']);
        expect(console.warn).toHaveBeenCalledWith(
          'Replay 1: weather left out of the build',
          expect.objectContaining({ message: 'OpenF1 responded 503' })
        );
      });

      /* Rejects with OpenF1's cancellation when the current fill's signal aborts */
      const untilCancelled = () => {
        const signal = currentOpenF1Fill()?.signal;
        return new Promise((_resolve, reject) =>
          signal?.addEventListener('abort', () =>
            reject(new OpenF1Error('OpenF1 request cancelled', { cause: signal.reason }))
          )
        );
      };

      it('stays quiet about weather and pit stops cancelled by the deadline', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        vi.spyOn(console, 'log').mockImplementation(() => undefined);
        // A required request and both optional ones still running when the deadline passes
        vi.mocked(openf1Fetch).mockImplementation(((
          endpoint: string,
          params?: Record<string, unknown>
        ) =>
          ['position', 'weather', 'pit'].includes(endpoint)
            ? untilCancelled()
            : answer(endpoint, params)) as typeof openf1Fetch);

        const outcome = measureOpenF1Usage(build, {
          scope: 'timeline',
          key: 1,
          deadline: 20
        });

        await expect(outcome).rejects.toThrow(/cancelled/);
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(warn).not.toHaveBeenCalledWith(
          expect.stringMatching(/left out of the build/),
          expect.anything()
        );
      });

      it('says weather was left out when it failed before a required request did', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        vi.spyOn(console, 'log').mockImplementation(() => undefined);
        vi.mocked(openf1Fetch).mockImplementation(((
          endpoint: string,
          params?: Record<string, unknown>
        ) => {
          if (endpoint === 'weather')
            return Promise.reject(new OpenF1Error('OpenF1 responded 503', { status: 503 }));
          if (endpoint === 'intervals')
            // Fails a little later, once weather has already given up
            return new Promise((_resolve, reject) =>
              setTimeout(() => reject(new OpenF1Error('OpenF1 responded 500', { status: 500 })), 10)
            );
          return answer(endpoint, params);
        }) as typeof openf1Fetch);

        await expect(fill(12)).rejects.toThrow(/500/);

        expect(warn).toHaveBeenCalledWith(
          'Replay 1: weather left out of the build',
          expect.objectContaining({ message: 'OpenF1 responded 503' })
        );
      });
    });

    it('does not warn for a clean build', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      await build();

      expect(warn).not.toHaveBeenCalled();
    });

    // QA: Next's control-flow errors are not swallowed as a missing optional request
    it('rethrows a Next control-flow error from weather or pit stops', async () => {
      for (const endpoint of ['weather', 'pit']) {
        let thrown: unknown;
        try {
          notFound();
        } catch (error) {
          thrown = error;
        }
        vi.mocked(openf1Fetch).mockImplementation(((
          requested: string,
          params?: Record<string, unknown>
        ) =>
          requested === endpoint
            ? Promise.reject(thrown)
            : answer(requested, params)) as typeof openf1Fetch);

        await expect(build()).rejects.toBe(thrown);
      }
    });
  });

  describe('when the data is too thin to build from', () => {
    afterEach(() => vi.restoreAllMocks());

    it.each(THIN_RACES)('is not replayable with $name', async ({ rows, problem }) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      vi.mocked(openf1Fetch).mockImplementation(((
        endpoint: string,
        params?: Record<string, unknown>
      ) =>
        endpoint in rows
          ? Promise.resolve(rows[endpoint as keyof typeof rows])
          : answer(endpoint, params)) as typeof openf1Fetch);

      const error = await assembleTimeline({
        sessionKey: 1,
        sessionStart: at(-3600),
        circuitKey: 9999,
        gmtOffset: '04:00:00',
        settling: false
      }).catch((thrown: unknown) => thrown);

      expect(error).toBeInstanceOf(NotReplayableError);
      expect((error as NotReplayableError).problems).toEqual([expect.stringMatching(problem)]);
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^Replay 1 not built: /));
    });
  });

  describe('choosing the outline lap', () => {
    const build = () =>
      assembleTimeline({
        sessionKey: 1,
        sessionStart: at(-3600),
        circuitKey: 9999,
        gmtOffset: '04:00:00',
        settling: false
      });
    const withRows = (rows: Record<string, unknown[]>) =>
      vi
        .mocked(openf1Fetch)
        .mockImplementation(((endpoint: string, params?: Record<string, unknown>) =>
          endpoint in rows
            ? Promise.resolve(rows[endpoint])
            : answer(endpoint, params)) as typeof openf1Fetch);

    afterEach(() => vi.restoreAllMocks());

    it('skips a lap timed too short to draw, for the next quickest', async () => {
      // Car 1's second lap timed at 5 s: the quickest, with too few samples for an outline
      withRows({
        laps: laps.map(lap =>
          lap.driverNumber === 1 && lap.lapNumber === 2 ? { ...lap, duration: 5 } : lap
        )
      });
      const { timeline } = await build();

      expect(timeline.track.length).toBeCloseTo(LAP_LENGTH, -1);
    });

    it('is not replayable, and says so, without a lap with fresh location data', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      // No location data at all: no lap has fresh positions
      withRows({ location: [] });
      const error = await build().catch((thrown: unknown) => thrown);

      expect(error).toBeInstanceOf(NotReplayableError);
      expect((error as NotReplayableError).problems).toEqual(['no lap with fresh location data']);
      expect(warn).toHaveBeenCalledWith('Replay 1 not built: no lap with fresh location data');
    });
  });
});
