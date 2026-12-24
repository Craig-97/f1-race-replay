// @vitest-environment node
import { decodeTimeline } from './decode';
import { openingLapExcerpt } from './excerpt';
import { pointAt } from './interpolate';
import { towerAt } from './tower';
import { REPLAY_VERSION, ReplayTimeline } from './types';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

/* `seconds` steps of `speed` m/s after a 0 start, delta-encoded */
const steady = ({ speed, seconds }: { speed: number; seconds: number }) => [
  0,
  ...Array.from({ length: seconds }, () => speed)
];

/*
 * A 20-car race the size of a real one where it counts: 1,100 outline points (one decimal), a
 * 300-point path, 1 Hz progress for 400 s, lap 2 from 104.5 s and an overtake every 4 s (one
 * car's report half a second before the other's, as OpenF1 sends them).
 */
const twentyCarRace = (): ReplayTimeline => {
  const numbers = Array.from({ length: 20 }, (_, index) => index + 1);
  const round1 = (value: number) => Math.round(value * 10) / 10;
  const angle = (index: number, count: number) => (index / count) * 2 * Math.PI;
  const points = Array.from({ length: 1100 }, (_, index) => [
    round1(500 + 480 * Math.cos(angle(index, 1100))),
    round1(500 + 300 * Math.sin(angle(index, 1100)))
  ]).flat();
  const path = `${Array.from(
    { length: 300 },
    (_, index) =>
      `${index === 0 ? 'M' : 'L'}${Math.round(500 + 480 * Math.cos(angle(index, 300)))} ${Math.round(
        500 + 300 * Math.sin(angle(index, 300))
      )}`
  ).join('')}Z`;

  const order = [...numbers];
  const positions: ReplayTimeline['positions'] = order.map((driver, index) => [
    0,
    driver,
    index + 1
  ]);
  for (let step = 0, time = 130; time < 3000; step++, time += 40) {
    const place = (step * 7) % 19;
    [order[place], order[place + 1]] = [order[place + 1], order[place]];
    positions.push([time, order[place], place + 1], [time + 5, order[place + 1], place + 2]);
  }

  return {
    version: REPLAY_VERSION,
    sessionKey: 11428,
    t0: '2026-11-29T16:59:50.000Z',
    duration: 400,
    lightsOut: 10,
    totalLaps: 57,
    positionQuality: 'good',
    track: {
      length: 5500,
      step: 5,
      points,
      path,
      viewBox: [0, 0, 1000, 800],
      startAngle: 0,
      north: -90
    },
    drivers: numbers.map(number => ({
      number,
      code: `D${String(number).padStart(2, '0')}`,
      name: `Driver ${number}`,
      surname: `Surname ${number}`,
      team: `Team ${Math.ceil(number / 2)}`,
      colour: '#3671C6',
      photo: null,
      marker: number % 2 === 1 ? 'solid' : 'ring'
    })),
    progress: Object.fromEntries(
      numbers.map(number => [
        number,
        [
          0,
          ...Array.from({ length: 400 }, (_, second) =>
            second < 10 ? 0 : 50 + ((second * 7 + number * 3) % 20)
          )
        ]
      ])
    ),
    laps: Object.fromEntries(numbers.map(n => [n, [100 + n, 1040 + n * 5, 2000 + n * 5]])),
    positions,
    gaps: {
      step: 40,
      values: Object.fromEntries(numbers.map(n => [n, Array.from({ length: 101 }, () => 1)])),
      intervals: Object.fromEntries(numbers.map(n => [n, Array.from({ length: 101 }, () => 1)]))
    },
    sectors: Object.fromEntries(
      numbers.map(n => [n, Array.from({ length: 9 }, (_, index) => 30_000 + index * 7 + n)])
    ),
    lapTimes: Object.fromEntries(numbers.map(n => [n, [[1, null]]])),
    weather: Array.from({ length: 8 }, (_, index) => [index * 600, 221, 274, 86, 14, 225, 0]),
    stints: numbers.map(n => [n, 1, 57, 'medium', 0]),
    pits: [],
    raceControl: [],
    radio: [],
    overtakes: [],
    trackStatus: [],
    chequered: 3900,
    classification: numbers.map(driver => ({ driver, position: driver, status: 'finished' }))
  };
};

/* The excerpt's tower (top five, lap, clock, track status) at each half second, and the full one's */
const towersMatch = (full: ReplayTimeline) => {
  const excerpt = openingLapExcerpt(full);
  const from = full.lightsOut - excerpt.lightsOut;
  const decodedFull = decodeTimeline(full);
  const decodedExcerpt = decodeTimeline(excerpt);
  const view = (decoded: typeof decodedFull, time: number) => {
    const { rows, lap, clock, trackStatus } = towerAt(decoded, time);
    return { top: rows.slice(0, 5).map(r => [r.driver, r.status]), lap, clock, trackStatus };
  };
  for (let time = 0; time <= excerpt.duration; time += 0.5) {
    expect(view(decodedExcerpt, time), `at ${time} s`).toEqual(view(decodedFull, time + from));
  }
};

describe('openingLapExcerpt', () => {
  // Sample: lights out at 10 s, the leader starts lap 2 at 40 s, so the window is 7-42 s
  const excerpt = openingLapExcerpt(sampleTimeline);

  it('runs from 3 s before lights out to 2 s after the leader starts lap 2', () => {
    expect(excerpt).toMatchObject({
      t0: '2025-12-07T12:59:57.000Z',
      duration: 35,
      lightsOut: 3,
      version: REPLAY_VERSION,
      sessionKey: 42,
      totalLaps: 3,
      positionQuality: 'good'
    });
    expect(excerpt.drivers.map(driver => driver.code)).toEqual(['D1', 'D2', 'D3', 'D4']);
    expect(excerpt).toMatchObject({ raceControl: [], radio: [], overtakes: [] });
  });

  it('keeps every fourth outline point from the timing line, in whole units, 20 m apart', () => {
    const { points, step, ...rest } = openingLapExcerpt({
      ...sampleTimeline,
      track: { ...sampleTimeline.track, points: sampleTimeline.track.points.map(v => v + 0.4) }
    }).track;
    const { points: _points, step: _step, ...fullRest } = sampleTimeline.track;

    expect(step).toBe(20);
    // Points 0 and 4 of 8, rounded: the 38 m lap closes with an 18 m segment
    expect(points).toEqual([0, 0, 20, 0]);
    expect(rest).toEqual(fullRest);
  });

  it('places a car on the thinned outline within 2 units of the full one, all the way round', () => {
    const full = twentyCarRace().track;
    const thin = openingLapExcerpt(twentyCarRace()).track;

    expect(thin.points).toHaveLength(Math.ceil(1100 / 4) * 2);
    for (let distance = 0; distance <= full.length; distance += 0.5) {
      const a = pointAt(full, distance);
      const b = pointAt(thin, distance);
      expect(Math.hypot(a.x - b.x, a.y - b.y), `at ${distance} m`).toBeLessThan(2);
    }
  });

  it('keeps only the classification of cars whose series ends inside the window', () => {
    // No one retires on the sample's opening lap
    expect(excerpt.classification).toEqual([]);

    const retired = openingLapExcerpt({
      ...sampleTimeline,
      progress: {
        ...sampleTimeline.progress,
        2: steady({ speed: 45, seconds: 20 }),
        4: steady({ speed: 30, seconds: 30 })
      }
    });

    expect(retired.classification).toEqual([
      { driver: 2, position: null, status: 'dnf' },
      { driver: 4, position: null, status: 'dsq' }
    ]);
  });

  it('shifts every time to the new start, keeping lap 1 and 2 starts inside the window', () => {
    expect(excerpt.laps).toEqual({ 1: [30, 330], 2: [30, 350], 3: [30], 4: [30] });
    expect(excerpt.positions).toEqual([
      [0, 1, 1],
      [0, 2, 2],
      [0, 3, 3],
      [0, 4, 4],
      [230, 3, 2],
      [235, 2, 3]
    ]);
    // The Safety Car from 20 to 30 s; car 3's stop (45-55 s) is after the window
    expect(excerpt.trackStatus).toEqual([[130, 230, 'sc']]);
    expect(excerpt.pits).toEqual([]);
  });

  it('keeps the chequered flag after the end, and drops gaps, stints, sectors and weather', () => {
    expect(excerpt.chequered).toBe(730);
    expect(excerpt.chequered).toBeGreaterThan(excerpt.duration * 10);
    const { gaps, stints, sectors, lapTimes, weather } = excerpt;

    expect({ gaps, stints, sectors, lapTimes, weather }).toEqual({
      gaps: { step: 40, values: {}, intervals: {} },
      stints: [],
      sectors: {},
      lapTimes: {},
      weather: []
    });
  });

  it('re-encodes progress so it decodes to the original slice', () => {
    const full = decodeTimeline(sampleTimeline).progress;
    const cut = decodeTimeline(excerpt).progress;

    [1, 2, 3, 4].forEach(driver => {
      expect(Array.from(cut[driver])).toEqual(Array.from(full[driver].subarray(7, 43)));
    });
    expect(excerpt.progress[1][0]).toBe(350);
  });

  it('keeps a lap-1 retirement’s shorter series, so the car goes out', () => {
    const retired = openingLapExcerpt({
      ...sampleTimeline,
      progress: { ...sampleTimeline.progress, 2: steady({ speed: 45, seconds: 20 }) }
    });
    const decoded = decodeTimeline(retired);

    expect(decoded.progress[2]).toHaveLength(14);
    expect(towerAt(decoded, 12).rows.find(r => r.driver === 2)!.status).toBe('running');
    expect(towerAt(decoded, 14).rows.find(r => r.driver === 2)!.status).toBe('out');
  });

  it('stops 150 s after lights out when lap 1 runs long or lap 2 has no start', () => {
    const long = {
      ...sampleTimeline,
      duration: 400,
      progress: { 1: steady({ speed: 10, seconds: 400 }) },
      chequered: 3900
    };
    const redFlag = openingLapExcerpt({ ...long, laps: { 1: [100, 2400] } });
    const noLapTwo = openingLapExcerpt({ ...long, laps: { 1: [100] } });

    expect(redFlag.duration).toBe(153);
    expect(redFlag.laps).toEqual({ 1: [30] });
    expect(noLapTwo.duration).toBe(153);
    expect(decodeTimeline(noLapTwo).progress[1]).toHaveLength(154);
  });

  it('clips track status periods and pit lane time to the window', () => {
    const clipped = openingLapExcerpt({
      ...sampleTimeline,
      trackStatus: [
        [20, 60, 'vsc'],
        [50, 300, 'sc'],
        [350, 900, 'red'],
        [950, 990, 'vsc']
      ],
      // A pit-lane starter (in the lane from 5 s, out at 15 s) and a stop after the window
      pits: [
        [4, 150, 100, 23],
        [3, 550, 100, null]
      ]
    });

    expect(clipped.trackStatus).toEqual([
      [0, 230, 'sc'],
      [280, 350, 'red']
    ]);
    expect(clipped.pits).toEqual([[4, 80, 80, 23]]);
  });

  it('gives the same tower as the full timeline at the same moment', () => {
    towersMatch(sampleTimeline);
    towersMatch(twentyCarRace());
    // Lap-1 retirements, one of them later disqualified, read their status from the classification
    towersMatch({
      ...sampleTimeline,
      progress: {
        ...sampleTimeline.progress,
        2: steady({ speed: 45, seconds: 20 }),
        4: steady({ speed: 30, seconds: 30 })
      }
    });
  });

  it('keeps a 20-car, 100 s, 1,100-point excerpt within 32 KB', () => {
    const race = openingLapExcerpt(twentyCarRace());

    expect(race.duration).toBe(100);
    expect(JSON.stringify(race).length).toBeLessThanOrEqual(32_000);
  });
});
