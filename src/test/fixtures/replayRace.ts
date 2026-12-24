/*
 * A tiny synthetic race for the replay builder: a 1 km circle, three cars, three laps.
 * - Car 1 (Red, solid) leads from the front at 50 m/s and wins.
 * - Car 2 (Red, ring) runs 45 m/s and stops on track 1,530 m in (DNF, lap 2).
 * - Car 3 (Blue, no colour from OpenF1) runs 25 m/s and finishes a lap down.
 * A VSC runs from 20 s to 30 s after lights out; the flag falls when car 1 finishes. It rains
 * from 50 s.
 * Rows use our parsed OpenF1 types; samples are in decimetres like OpenF1's.
 */
import {
  Driver,
  Interval,
  Lap,
  LocationSample,
  Overtake,
  PitStop,
  PositionChange,
  RaceControlMessage,
  SessionResult,
  Stint,
  TeamRadio,
  Weather
} from '~/lib/openf1/schemas';
import { replayWindow } from '~/lib/replay/window';
import { buildOutline } from '~/lib/track/outline';
import { circle } from '~/test/tracks';

export const LIGHTS_OUT = Date.parse('2025-12-07T13:00:00Z');
export const LAP_LENGTH = 1000;
const track = circle(LAP_LENGTH);
/* Epoch ms, `seconds` after lights out */
export const at = (seconds: number) => LIGHTS_OUT + seconds * 1000;

const cars = [
  { number: 1, grid: -10, speed: 50, stopAt: Infinity, laps: 3 },
  { number: 2, grid: -30, speed: 45, stopAt: 1530, laps: 2 },
  { number: 3, grid: -50, speed: 25, stopAt: Infinity, laps: 2 }
];

/* Seconds after lights out when the car has covered `distance` metres from the line */
const timeAt = (car: (typeof cars)[number], distance: number) => (distance - car.grid) / car.speed;

// Car 1 takes the flag after 3 laps; car 3 finishes when it next crosses the line
export const FINISH = timeAt(cars[0], 3 * LAP_LENGTH);
const CAR3_FINISH = timeAt(cars[2], 2 * LAP_LENGTH);
export const END = CAR3_FINISH;

export const location: LocationSample[] = cars.flatMap(car => {
  const samples: LocationSample[] = [];
  for (let t = -12; t <= END + 12; t += 0.27) {
    const distance = Math.min(car.grid + car.speed * Math.max(0, t), car.stopAt);
    const [x, y] = track.at(distance);
    samples.push({
      time: at(t),
      driverNumber: car.number,
      x: Math.round(x * 10),
      y: Math.round(y * 10)
    });
  }
  return samples;
});

// OpenF1 also lists the winner's slow lap after the flag, untimed
const coolDownLap: Lap = {
  driverNumber: 1,
  lapNumber: 4,
  startTime: at(timeAt(cars[0], 3 * LAP_LENGTH)),
  duration: null,
  sectors: [null, null, null],
  isPitOutLap: false
};

// Sectors end 300 m and 700 m into the lap
const SECTOR_ENDS = [300, 700, LAP_LENGTH];
const round3 = (seconds: number) => Math.round(seconds * 1000) / 1000;

/*
 * Laps with their sectors (null once the car has stopped). Car 1's lap 1 has no S1, as OpenF1
 * often sends it.
 */
const raceLaps: Lap[] = cars.flatMap(car =>
  Array.from({ length: car.laps }, (_, index) => {
    const lapNumber = index + 1;
    const lapFrom = index * LAP_LENGTH;
    const start = lapNumber === 1 ? 0 : timeAt(car, lapFrom);
    const end = timeAt(car, lapNumber * LAP_LENGTH);
    const finished = lapNumber * LAP_LENGTH <= car.stopAt;
    const sectors = SECTOR_ENDS.map((sectorEnd, sector) => {
      if (lapFrom + sectorEnd > car.stopAt) return null;
      const from = sector === 0 ? start : timeAt(car, lapFrom + SECTOR_ENDS[sector - 1]);
      return round3(timeAt(car, lapFrom + sectorEnd) - from);
    }) as Lap['sectors'];
    if (car.number === 1 && lapNumber === 1) sectors[0] = null;
    return {
      driverNumber: car.number,
      lapNumber,
      startTime: at(start),
      duration: finished ? end - start : null,
      sectors,
      isPitOutLap: false
    } satisfies Lap;
  })
);

export const laps = [...raceLaps, coolDownLap];

export const drivers: Driver[] = [
  // Car 1 has OpenF1's last name; the others fall back to the full name's capitalised words
  { number: 1, code: 'AAA', name: 'Alice ALPHA', last: 'Alpha', team: 'Red', colour: '#FF0000' },
  { number: 2, code: 'BBB', name: 'Bob DE BRAVO', last: null, team: 'Red', colour: '#FF0000' },
  { number: 3, code: 'CCC', name: 'Cat CHARLIE', last: null, team: 'Blue', colour: null }
].map(d => ({
  meetingKey: 1,
  sessionKey: 1,
  driverNumber: d.number,
  code: d.code,
  fullName: d.name,
  lastName: d.last,
  teamName: d.team,
  teamColour: d.colour,
  photo: d.number === 3 ? null : `https://media.formula1.com/${d.code}.transform/6col/image.png`
}));

export const positions: PositionChange[] = [
  { time: at(-3600), driverNumber: 1, position: 1 },
  { time: at(-3600), driverNumber: 2, position: 2 },
  { time: at(-3600), driverNumber: 3, position: 3 },
  // Car 2 stops; car 3 goes past
  { time: at(45), driverNumber: 3, position: 2 },
  { time: at(45), driverNumber: 2, position: 3 }
];

export const intervals: Interval[] = [
  { time: at(5), driverNumber: 1, gapToLeader: 0, interval: 0 },
  { time: at(5), driverNumber: 2, gapToLeader: 1.234, interval: 1.234 },
  { time: at(5), driverNumber: 3, gapToLeader: null, interval: null },
  { time: at(50), driverNumber: 3, gapToLeader: 30.04, interval: 30.04 },
  // Lapped, but OpenF1 still times the gap to the car ahead
  { time: at(70), driverNumber: 3, gapToLeader: { laps: 1 }, interval: 7.072 },
  { time: at(75), driverNumber: 3, gapToLeader: { laps: 1 }, interval: { laps: 1 } }
];

export const stints: Stint[] = [
  {
    driverNumber: 1,
    stintNumber: 1,
    lapStart: 1,
    lapEnd: null,
    compound: 'medium',
    tyreAgeAtStart: 0
  },
  { driverNumber: 3, stintNumber: 1, lapStart: 1, lapEnd: 1, compound: 'soft', tyreAgeAtStart: 0 },
  {
    driverNumber: 3,
    stintNumber: 2,
    lapStart: null,
    lapEnd: null,
    compound: 'hard',
    tyreAgeAtStart: 2
  }
];

export const pits: PitStop[] = [
  { time: at(40), driverNumber: 3, lapNumber: 1, laneDuration: 20.54, stopDuration: 2.31 },
  // Older sessions have no lane time: no PIT shown, and no reason to reject the race
  { time: at(41), driverNumber: 1, lapNumber: 2, laneDuration: null, stopDuration: null }
];

const message = (seconds: number, fields: Partial<RaceControlMessage>): RaceControlMessage => ({
  time: at(seconds),
  category: 'Other',
  flag: null,
  scope: null,
  message: '',
  lapNumber: null,
  driverNumber: null,
  ...fields
});

export const raceControl: RaceControlMessage[] = [
  message(-1800, { category: 'Flag', flag: 'GREEN', scope: 'Track', message: 'GREEN LIGHT' }),
  message(20, { category: 'SafetyCar', message: 'VIRTUAL SAFETY CAR DEPLOYED' }),
  message(30, { category: 'SafetyCar', message: 'VIRTUAL SAFETY CAR ENDING' }),
  message(FINISH, {
    category: 'Flag',
    flag: 'CHEQUERED',
    scope: 'Track',
    message: 'CHEQUERED FLAG'
  })
];

export const results: SessionResult[] = [
  { driverNumber: 1, position: 1, laps: 3, dnf: false, duration: FINISH, gapToLeader: 0 },
  { driverNumber: 3, position: 2, laps: 2, dnf: false, duration: null, gapToLeader: { laps: 1 } },
  { driverNumber: 2, position: null, laps: 1, dnf: true, duration: null, gapToLeader: null }
].map(result => ({
  sessionKey: 1,
  points: 0,
  qualifyingTimes: null,
  dns: false,
  dsq: false,
  ...result
}));

const RADIO = 'https://livetiming.formula1.com/static/2025/race/TeamRadio';

/* The circuit's local time is 4 hours ahead of UTC */
export const GMT_OFFSET = '04:00:00';

export const radio: TeamRadio[] = [
  // Recorded 15 s after lights out, published a minute later
  { time: at(75), driverNumber: 1, url: `${RADIO}/AAA_1_20251207_170015.mp3` },
  // Before the replay starts
  { time: at(-600), driverNumber: 3, url: `${RADIO}/CCC_3_20251207_164900.mp3` },
  // No time in its name: when it was published
  { time: at(50), driverNumber: 3, url: `${RADIO}/CCC_3.mp3` }
];

export const overtakes: Overtake[] = [
  // Car 2 has stopped: not a pass
  { time: at(45), driverNumber: 3, overtakenNumber: 2, position: 2 }
];

const reading = (seconds: number, fields: Partial<Weather> = {}): Weather => ({
  time: at(seconds),
  airTemperature: 22.14,
  trackTemperature: 27.36,
  humidity: 86,
  windSpeed: 1.44,
  windDirection: 225,
  raining: false,
  ...fields
});

// One a minute from long before the window to after it; rain from 50 s
export const weather: Weather[] = [
  reading(-130, { airTemperature: 21 }),
  // Out of order, as nothing promises they won't be
  reading(50, { raining: true, humidity: 92.4, windDirection: 359.6 }),
  reading(-70),
  reading(110)
];

export const samplesOf = (driver: number) =>
  location.filter(sample => sample.driverNumber === driver);
export const lapsOf = (driver: number) => laps.filter(lap => lap.driverNumber === driver);
export const resultOf = (driver: number) => results.find(r => r.driverNumber === driver);

export const window = replayWindow({ laps, positions, raceControl, sessionStart: at(-3600) });

// From car 1's second lap, as the builder would pick it
const outlineLap = lapsOf(1)[1];
export const outline = buildOutline(samplesOf(1), {
  startTime: outlineLap.startTime!,
  duration: outlineLap.duration!
});
