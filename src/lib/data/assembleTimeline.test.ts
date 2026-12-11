// @vitest-environment node
import { Comparison } from '~/lib/openf1';
import { openf1Fetch } from '~/lib/openf1/client';
import { REPLAY_VERSION } from '~/lib/replay';
import { assembleTimeline } from './assembleTimeline';
import {
  at,
  drivers,
  intervals,
  laps,
  location,
  pits,
  positions,
  raceControl,
  results,
  stints,
  weather
} from '~/test/fixtures/replayRace';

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
  weather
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

  it('makes 14 OpenF1 requests for a 22-car race, weather included', async () => {
    const timeline = await assembleTimeline({
      sessionKey: 1,
      sessionStart: at(-3600),
      circuitKey: 9999,
      settling: false
    });
    const endpoints = vi.mocked(openf1Fetch).mock.calls.map(([endpoint]) => endpoint);

    expect(endpoints).toHaveLength(14);
    expect(endpoints.filter(endpoint => endpoint === 'location')).toHaveLength(5);
    expect(new Set(endpoints.filter(endpoint => endpoint !== 'location'))).toEqual(
      new Set(Object.keys(ROWS))
    );
    expect(vi.mocked(openf1Fetch)).toHaveBeenCalledWith('weather', { session_key: 1 });
    expect(timeline.version).toBe(REPLAY_VERSION);
    expect(timeline.weather).toHaveLength(2);
    expect(timeline.sectors[1]).toHaveLength(9);
  });

  it('makes the same 14 requests while the race is settling, weather included', async () => {
    const timeline = await assembleTimeline({
      sessionKey: 1,
      sessionStart: at(-3600),
      circuitKey: 9999,
      settling: true
    });
    const endpoints = vi.mocked(openf1Fetch).mock.calls.map(([endpoint]) => endpoint);

    expect(endpoints).toHaveLength(14);
    expect(endpoints.filter(endpoint => endpoint === 'location')).toHaveLength(5);
    expect(vi.mocked(openf1Fetch)).toHaveBeenCalledWith('weather', { session_key: 1 });
    expect(timeline.weather).toHaveLength(2);
  });

  it('builds a race with no weather, settling or not', async () => {
    const noWeather = (endpoint: string, params?: Record<string, unknown>) =>
      endpoint === 'weather' ? Promise.resolve([]) : answer(endpoint, params);
    vi.mocked(openf1Fetch).mockImplementation(noWeather as typeof openf1Fetch);
    const build = (settling: boolean) =>
      assembleTimeline({ sessionKey: 1, sessionStart: at(-3600), circuitKey: 9999, settling });

    expect((await build(true)).weather).toEqual([]);
    expect((await build(false)).weather).toEqual([]);
  });
});
