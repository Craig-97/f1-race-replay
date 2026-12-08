// @vitest-environment node
import { Compound, Lap, Stint } from '~/lib/openf1';
import { ClassificationRow } from '~/lib/season';
import { buildFastestLaps } from './buildFastestLaps';

const driver = (driverNumber: number, code: string): ClassificationRow => ({
  position: null,
  driverNumber,
  code,
  name: `Driver ${code}`,
  surname: code,
  team: 'Team',
  teamColour: '#123456',
  laps: 0,
  points: 0,
  status: 'finished',
  duration: null,
  gapToLeader: null
});

const lap = (
  driverNumber: number,
  fields: Partial<Lap> & Pick<Lap, 'lapNumber' | 'duration'>
): Lap => ({
  driverNumber,
  startTime: fields.lapNumber * 100_000,
  sectors: [null, null, null],
  speeds: { i1: null, i2: null, trap: null },
  isPitOutLap: false,
  ...fields
});

const stint = (
  driverNumber: number,
  fields: { laps: [number | null, number | null]; compound: Compound; age: number | null }
): Stint => ({
  driverNumber,
  stintNumber: fields.laps[0] ?? 0,
  lapStart: fields.laps[0],
  lapEnd: fields.laps[1],
  compound: fields.compound,
  tyreAgeAtStart: fields.age
});

// Finishing order; HAD retired on lap 1 without a timed lap
const classification = [
  driver(1, 'VER'),
  driver(4, 'NOR'),
  driver(16, 'LEC'),
  driver(44, 'HAM'),
  driver(81, 'PIA'),
  driver(6, 'HAD')
];

const laps = [
  lap(1, { lapNumber: 2, duration: 89.5, sectors: [18.1, 38.5, 32.9] }),
  lap(1, { lapNumber: 10, duration: 89.117, sectors: [18.085, 38.383, 32.649] }),
  // The same time later on: the first one stands
  lap(1, { lapNumber: 15, duration: 89.117, sectors: [18.085, 38.383, 32.649] }),
  lap(4, { lapNumber: 12, duration: 89.529, sectors: [18.2, 38.3, 33.029] }),
  lap(4, { lapNumber: 13, duration: null }),
  // Equal to NOR's but set later, with no first sector
  lap(16, { lapNumber: 20, duration: 89.529, sectors: [null, 38.6, 32.649] }),
  // Pit out-laps count
  lap(44, {
    lapNumber: 30,
    duration: 90,
    sectors: [18.085, 38.9, 33.015],
    isPitOutLap: true
  }),
  lap(81, { lapNumber: 1, duration: 95, startTime: null }),
  lap(6, { lapNumber: 1, duration: null }),
  // Not in the classification
  lap(99, { lapNumber: 5, duration: 80 })
];

const stints = [
  stint(1, { laps: [1, 10], compound: 'medium', age: 0 }),
  stint(1, { laps: [11, null], compound: 'hard', age: 0 }),
  stint(4, { laps: [1, 11], compound: 'medium', age: 0 }),
  stint(4, { laps: [12, null], compound: 'soft', age: 3 }),
  stint(16, { laps: [1, null], compound: 'unknown', age: null }),
  stint(44, { laps: [1, 25], compound: 'hard', age: 0 }),
  stint(44, { laps: [null, null], compound: 'soft', age: 0 }),
  stint(81, { laps: [1, 20], compound: 'intermediate', age: 2 })
];

const rows = buildFastestLaps({ laps, stints, classification });
const row = (code: string) => rows.find(r => r.code === code)!;

describe('buildFastestLaps', () => {
  it('ranks every classified driver by their quickest lap, untimed drivers last', () => {
    expect(rows.map(r => [r.rank, r.code, r.lapNumber, r.time])).toEqual([
      [1, 'VER', 10, 89.117],
      [2, 'NOR', 12, 89.529],
      [3, 'LEC', 20, 89.529],
      [4, 'HAM', 30, 90],
      [5, 'PIA', 1, 95],
      [null, 'HAD', null, null]
    ]);
  });

  it('gives the gap to the fastest lap to the millisecond, none for the fastest', () => {
    expect(rows.map(r => r.gap)).toEqual([null, 0.412, 0.412, 0.883, 5.883, null]);
  });

  it('copies the name and colour from the classification', () => {
    expect(row('VER')).toMatchObject({
      driverNumber: 1,
      name: 'Driver VER',
      surname: 'VER',
      teamColour: '#123456'
    });
  });

  it('marks the fastest lap and the quickest value of each sector, ties included', () => {
    expect(rows.map(r => r.isFastestLap)).toEqual([true, false, false, false, false, false]);
    expect(Object.fromEntries(rows.map(r => [r.code, r.fastestSectors]))).toEqual({
      VER: [true, false, true],
      NOR: [false, true, false],
      LEC: [false, false, true],
      HAM: [true, false, false],
      PIA: [false, false, false],
      HAD: [false, false, false]
    });
  });

  it('keeps null sectors as null', () => {
    expect(row('LEC').sectors).toEqual([null, 38.6, 32.649]);
    expect(row('PIA').sectors).toEqual([null, null, null]);
  });

  it("takes the tyre from the stint covering the lap, including a stint's last lap", () => {
    expect(row('VER')).toMatchObject({ compound: 'medium', tyreAge: 9 });
  });

  it('counts the age from the tyre age at the start of an open-ended stint', () => {
    expect(row('NOR')).toMatchObject({ compound: 'soft', tyreAge: 3 });
    expect(row('PIA')).toMatchObject({ compound: 'intermediate', tyreAge: 2 });
  });

  it('keeps an unknown compound, and a null age where OpenF1 has none', () => {
    expect(row('LEC')).toMatchObject({ compound: 'unknown', tyreAge: null });
  });

  it('has no tyre when no stint covers the lap', () => {
    expect(row('HAM')).toMatchObject({ compound: null, tyreAge: null });
  });

  it('fills a driver with no timed lap with nulls', () => {
    expect(row('HAD')).toEqual({
      driverNumber: 6,
      code: 'HAD',
      name: 'Driver HAD',
      surname: 'HAD',
      teamColour: '#123456',
      rank: null,
      lapNumber: null,
      time: null,
      gap: null,
      sectors: [null, null, null],
      compound: null,
      tyreAge: null,
      isFastestLap: false,
      fastestSectors: [false, false, false]
    });
  });

  it('returns untimed rows only when no lap is timed', () => {
    const untimed = buildFastestLaps({ laps: [], stints: [], classification });
    expect(untimed.map(r => [r.rank, r.time])).toEqual(classification.map(() => [null, null]));
  });
});
