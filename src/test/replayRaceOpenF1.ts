import { GET } from '~/app/api/replays/[sessionKey]/route';
import { Comparison } from '~/lib/openf1';
import { openf1Fetch } from '~/lib/openf1/client';
import { Race } from '~/lib/season';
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

/*
 * The synthetic race (`~/test/fixtures/replayRace`) end to end through the replay route, for
 * tests that mock the client: `vi.mock('~/lib/openf1/client', () => ({ openf1Fetch: vi.fn() }))`.
 */

export const SESSION_KEY = 11428;
export const SESSION_START = at(-3600);

/* The race's rows per OpenF1 endpoint; location is answered per request */
export const RACE_ROWS: Record<string, unknown[]> = {
  drivers,
  laps,
  position: positions,
  intervals,
  stints,
  pit: pits,
  race_control: raceControl,
  session_result: results,
  weather,
  team_radio: [],
  overtakes: []
};

/*
 * Mocked OpenF1 answering from the race, with `rows` swapped in per endpoint and `samples` as
 * location, filtered to each request's drivers and time window
 */
export const answerFromRace = ({
  rows = {},
  samples = location
}: {
  rows?: Record<string, unknown[]>;
  samples?: typeof location;
} = {}) =>
  vi.mocked(openf1Fetch).mockImplementation(((
    endpoint: string,
    params: Record<string, unknown> = {}
  ) => {
    if (endpoint !== 'location') return Promise.resolve({ ...RACE_ROWS, ...rows }[endpoint]);
    const wanted = [params.driver_number].flat();
    const { gte, lte } = params.date as Comparison;
    return Promise.resolve(
      samples.filter(
        sample =>
          wanted.includes(sample.driverNumber) &&
          sample.time >= Number(gte) &&
          sample.time <= Number(lte)
      )
    );
  }) as typeof openf1Fetch);

/* The race as the season lookup finds it: finished long ago, so its result is final */
export const finishedRace = {
  sessionKey: SESSION_KEY,
  status: 'finished',
  startsAt: new Date(SESSION_START).toISOString(),
  endsAt: new Date(at(3600)).toISOString(),
  circuitKey: 9999
} as Race;

/* The replay route's response for the race */
export const getReplayResponse = () =>
  GET(new Request(`http://localhost/api/replays/${SESSION_KEY}`), {
    params: Promise.resolve({ sessionKey: String(SESSION_KEY) })
  });
