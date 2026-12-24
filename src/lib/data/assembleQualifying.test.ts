// @vitest-environment node
import { Comparison } from '~/lib/openf1';
import { openf1Fetch } from '~/lib/openf1/client';
import { qualifyingTowerAt } from '~/lib/qualifying';
import { decodeTimeline, NotReplayableError, REPLAY_VERSION } from '~/lib/replay';
import { assembleQualifying } from './assembleQualifying';
import { drivers as raceDrivers } from '~/test/fixtures/replayRace';
import { recordedInputs } from '~/test/qualifying';
import { circle, drive } from '~/test/tracks';

vi.mock('./raceData', async () => (await import('~/test/raceData')).raceDataPassThrough());
vi.mock('~/lib/openf1/client', () => ({ openf1Fetch: vi.fn() }));

/* Three cars of Britain 2026's recorded laps, driven round a circle: one out in each part */
const CARS = [12, 5, 31];
const recorded = recordedInputs('british2026');
const laps = recorded.laps
  .filter(({ driverNumber }) => CARS.includes(driverNumber))
  .map(lap => ({ ...lap, sectors: [null, null, null] as const }));
const isStart = ({ message }: { message: string }) => message.toUpperCase() === 'SESSION STARTED';
const firstStart = recorded.raceControl.find(isStart);
const lastStart = recorded.raceControl.findLastIndex(isStart);
const LENGTH = 5000;
const shape = circle(LENGTH);
const START = recorded.raceControl[0].time;
const GARAGE = shape.at(100);

/* Twice a second: round the lap while it is timed, else in the garage 100 m past the line */
const location = CARS.flatMap(driverNumber => {
  const timed = laps.filter(
    lap => lap.driverNumber === driverNumber && !lap.isPitOutLap && lap.startTime && lap.duration
  );
  const onLap = timed.flatMap(({ startTime, duration }) =>
    drive(shape, {
      from: 0,
      to: LENGTH,
      speed: LENGTH / duration!,
      every: 0.5,
      startTime: startTime!
    })
  );
  const parked = Array.from({ length: 4400 * 2 }, (_, index) => START - 60_000 + index * 500)
    .filter(
      time => !timed.some(l => time >= l.startTime! && time <= l.startTime! + l.duration! * 1000)
    )
    .map(time => ({ time, x: Math.round(GARAGE[0] * 10), y: Math.round(GARAGE[1] * 10) }));
  return [...onLap, ...parked].map(sample => ({ driverNumber, ...sample }));
}).toSorted((a, b) => a.time - b.time);

const ROWS: Record<string, unknown[]> = {
  drivers: CARS.map(driverNumber => ({
    ...raceDrivers[0],
    driverNumber,
    code: `D${driverNumber}`
  })),
  laps,
  race_control: recorded.raceControl,
  stints: CARS.map(driverNumber => ({
    driverNumber,
    stintNumber: 1,
    lapStart: 1,
    lapEnd: 30,
    compound: 'SOFT',
    tyreAgeAtStart: 0
  })),
  session_result: recorded.results
    .filter(({ driverNumber }) => CARS.includes(driverNumber))
    .map(({ driverNumber, position, times }) => ({
      sessionKey: 1,
      driverNumber,
      position,
      laps: 20,
      points: null,
      dnf: false,
      dns: false,
      dsq: false,
      duration: null,
      gapToLeader: null,
      qualifyingTimes: times
    })),
  weather: [],
  team_radio: []
};

const answer = (rows: Record<string, unknown[] | Error> = {}) =>
  vi.mocked(openf1Fetch).mockImplementation((async (
    endpoint: string,
    params: Record<string, unknown> = {}
  ) => {
    if (endpoint === 'location') {
      const { gte, lte } = params.date as Comparison;
      const wanted = [params.driver_number].flat();
      return location.filter(
        ({ driverNumber, time }) =>
          wanted.includes(driverNumber) && time >= Number(gte) && time <= Number(lte)
      );
    }
    const found = { ...ROWS, ...rows }[endpoint];
    if (found instanceof Error) throw found;
    return found;
  }) as typeof openf1Fetch);

const assemble = () =>
  assembleQualifying({
    sessionKey: 1,
    sprint: false,
    year: 2026,
    circuitKey: 9999,
    gmtOffset: '01:00:00',
    settling: false
  });

describe('assembleQualifying', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds a session from OpenF1’s data: three parts, cars in their garages, the result', async () => {
    answer();
    const { timeline, missing } = await assemble();
    const decoded = decodeTimeline(timeline);

    expect(missing).toEqual([]);
    expect(timeline.version).toBe(REPLAY_VERSION);
    expect(timeline.qualifying!.parts).toHaveLength(3);
    // 18 + 15 + 13 minutes, without the breaks: about 22 minutes less than the session took
    expect(timeline.duration).toBeGreaterThan(46 * 60);
    expect(timeline.duration).toBeLessThan(54 * 60);
    expect(qualifyingTowerAt(decoded, 1).rows.map(({ status }) => status)).toEqual([
      'garage',
      'garage',
      'garage'
    ]);
    expect(qualifyingTowerAt(decoded, timeline.duration).rows.map(({ driver }) => driver)).toEqual(
      CARS
    );
  });

  it('names a driver OpenF1 has a result for but doesn’t list', async () => {
    answer({ drivers: ROWS.drivers.slice(1) });
    const { timeline } = await assemble();
    const { rows } = qualifyingTowerAt(decodeTimeline(timeline), timeline.duration);
    expect(rows.map(({ driver }) => driver)).toEqual(CARS);
    expect(timeline.drivers.find(({ number }) => number === CARS[0])).toMatchObject({
      code: '12',
      surname: 'Car 12'
    });
  });

  it('goes without weather and radio when their request fails, and says so', async () => {
    answer({ weather: new Error('503'), team_radio: new Error('503') });
    expect((await assemble()).missing).toEqual(['weather', 'team radio']);
  });

  it.each([
    ['race control has no session start', { race_control: [] }],
    [
      'race control leaves out the start of Q1',
      { race_control: recorded.raceControl.filter(row => row !== firstStart) }
    ],
    ['race control ends in Q3', { race_control: recorded.raceControl.slice(0, lastStart + 1) }],
    ['there are no timed laps', { laps: laps.map(lap => ({ ...lap, duration: null })) }]
  ])('can’t be replayed when %s', async (_why, rows) => {
    answer(rows);
    await expect(assemble()).rejects.toThrow(NotReplayableError);
  });

  it('throws when OpenF1 fails for what it needs', async () => {
    answer({ race_control: new Error('OpenF1 responded 503') });
    await expect(assemble()).rejects.toThrow('503');
  });
});
