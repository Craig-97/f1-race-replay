/*
 * A small hand-written replay timeline for the player's sampling helpers and store, in the
 * payload's encoding (times in tenths from t0). 100 s long, lights out at 10 s, three laps:
 * - Car 1 leads throughout: laps at 10, 40, 70 s; the flag falls at 80 s.
 * - Car 2 runs second, loses the place to car 3 (car 3's update at 30 s, its own at 30.5 s)
 *   and retires at 50 s (its series ends).
 * - Car 3 is in the pit lane from 45 to 55 s (the stored time is the exit, 55 s), is a lap down
 *   from 40 s, and its series stops a second before the end (a finisher's series can stop short
 *   of the rounded duration).
 * - Car 4 runs last and is disqualified.
 * A Safety Car runs from 20 to 30 s. It's dry at the start and raining from 60 s.
 * Race control writes at 20, 25, 42 and 80 s; car 1's radio is at 35 s and car 3's at 60 s.
 */
import { deltaEncodeGaps, REPLAY_VERSION, ReplayTimeline } from '~/lib/replay';

/* 1 Hz progress `seconds + 1` samples long at `speed` m/s, delta-encoded */
const steady = ({ speed, seconds }: { speed: number; seconds: number }) =>
  Array.from({ length: seconds + 1 }, (_, index) => (index === 0 ? 0 : speed));

/*
 * Gap every 4 s from t0 (26 values for 100 s) from `values` by index, else the last given;
 * delta-encoded like the payload
 */
const gapSeries = (values: Record<number, number | null>) => {
  let current: number | null = null;
  return deltaEncodeGaps(
    Array.from({ length: 26 }, (_, index) => {
      if (index in values) current = values[index];
      return current;
    })
  );
};

export const sampleTimeline: ReplayTimeline = {
  version: REPLAY_VERSION,
  sessionKey: 42,
  t0: '2025-12-07T12:59:50.000Z',
  duration: 100,
  lightsOut: 10,
  totalLaps: 3,
  positionQuality: 'good',
  track: {
    length: 38,
    step: 5,
    // A straight run of 8 points 5 m apart, then a 3 m closing segment back to the start
    points: [0, 0, 5, 0, 10, 0, 15, 0, 20, 0, 25, 0, 30, 0, 35, 0],
    path: 'M0 0H35Z',
    viewBox: [0, 0, 1000, 500],
    startAngle: 0,
    north: -90
  },
  drivers: [1, 2, 3, 4].map(number => ({
    number,
    code: `D${number}`,
    name: `Driver ${number}`,
    surname: `Surname ${number}`,
    team: number < 3 ? 'Red' : 'Blue',
    colour: number < 3 ? '#FF0000' : '#0000FF',
    marker: number % 2 === 1 ? 'solid' : 'ring',
    photo: null
  })),
  progress: {
    1: steady({ speed: 50, seconds: 100 }),
    2: steady({ speed: 45, seconds: 50 }),
    3: steady({ speed: 40, seconds: 99 }),
    4: steady({ speed: 30, seconds: 100 })
  },
  laps: {
    1: [100, 400, 700],
    2: [100, 420],
    3: [100, 450, 800],
    4: [100, 500]
  },
  // Lap times are the sectors' sum unless listed in lapTimes
  sectors: {
    // 30, 30 and 10 s laps
    1: [10000, 12000, 8000, 9000, 12500, 8500, 3000, 4000, 3000],
    // Retires 8 s into lap 2, after S1
    2: [10500, 13000, 8500, 6000, null, null],
    // 35 s laps; S1 of lap 3 by the end
    3: [11000, 14000, 10000, 11500, 13500, 10000, 11000, null, null],
    // No S1 on lap 1
    4: [null, 15000, 13000, 12000, 16000, null]
  },
  lapTimes: { 1: [], 2: [], 3: [], 4: [[1, 40000]] },
  // Dry at t0, raining from 60 s
  weather: [
    [0, 221, 274, 86, 14, 225, 0],
    [600, 220, 272, 88, 12, 200, 1]
  ],
  positions: [
    [0, 1, 1],
    [0, 2, 2],
    [0, 3, 3],
    [0, 4, 4],
    [300, 3, 2],
    [305, 2, 3]
  ],
  gaps: {
    step: 40,
    values: {
      1: gapSeries({ 0: null, 1: 0 }),
      2: gapSeries({ 0: null, 1: 12, 2: 15, 13: null }),
      3: gapSeries({ 0: null, 1: 20, 10: -1 }),
      4: gapSeries({ 0: null, 1: 35 })
    },
    // To the car ahead in OpenF1's order (car 3 ahead of car 2 from the 9th value, 32 s)
    intervals: {
      1: gapSeries({ 0: null, 1: 0 }),
      2: gapSeries({ 0: null, 1: 12, 2: 15, 8: 5, 10: null }),
      3: gapSeries({ 0: null, 1: 8, 2: 5, 8: 20, 10: -1 }),
      4: gapSeries({ 0: null, 1: 15, 8: 20, 13: null })
    }
  },
  stints: [
    [1, 1, 3, 'medium', 0],
    [3, 1, 1, 'soft', 0],
    [3, 2, 3, 'hard', 3]
  ],
  pits: [[3, 550, 100, 23]],
  trackStatus: [[200, 300, 'sc']],
  chequered: 800,
  raceControl: [
    [200, 'SAFETY CAR DEPLOYED'],
    [250, 'SAFETY CAR IN THIS LAP'],
    [420, 'FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 3 (D3) - TRACK LIMITS'],
    [800, 'CHEQUERED FLAG']
  ],
  radio: [
    [350, 1, 'https://livetiming.formula1.com/static/race/TeamRadio/D1_1.mp3'],
    [600, 3, 'https://livetiming.formula1.com/static/race/TeamRadio/D3_3.mp3']
  ],
  overtakes: [[300, 3, 2, 2]],
  classification: [
    { driver: 1, position: 1, status: 'finished' },
    { driver: 3, position: 2, status: 'finished' },
    { driver: 2, position: null, status: 'dnf' },
    { driver: 4, position: null, status: 'dsq' }
  ]
};
