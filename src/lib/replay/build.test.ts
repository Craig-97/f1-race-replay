// @vitest-environment node
import { FALLBACK_TEAM_COLOUR } from '~/lib/season';
import { buildReplayTimeline, ReplayInputs } from './build';
import { driverProgress } from './driverProgress';
import { deltaDecode, deltaDecodeGaps } from './encode';
import { REPLAY_VERSION } from './types';
import { replayWindow } from './window';
import {
  at,
  drivers,
  intervals,
  lapsOf,
  laps,
  LIGHTS_OUT,
  outline,
  pits,
  positions,
  raceControl,
  resultOf,
  results,
  samplesOf,
  stints,
  window
} from '~/test/fixtures/replayRace';

const { frame: _frame, ...track } = outline;
const inputs: ReplayInputs = {
  sessionKey: 1,
  window,
  track,
  // OpenF1 sometimes lists a driver twice
  drivers: [...drivers, drivers[0]],
  laps,
  positions,
  intervals,
  stints,
  pits,
  raceControl,
  results,
  progress: Object.fromEntries(
    [1, 2, 3].map(driver => [
      driver,
      driverProgress({
        outline,
        samples: samplesOf(driver),
        laps: lapsOf(driver),
        result: resultOf(driver),
        window,
        redFlags: []
      }).series
    ])
  ),
  positionQuality: 'good'
};
const timeline = buildReplayTimeline(inputs);

/* A payload gap grid per car, delta encoding undone */
const decodeGaps = (grid: Record<number, (number | null)[]>) =>
  Object.fromEntries(
    Object.entries(grid).map(([driver, deltas]) => [driver, deltaDecodeGaps(deltas)])
  );

/* Tenths of a second after t0, from seconds after lights out */
const tenths = (seconds: number) => Math.round((at(seconds) - window.t0) / 100);

describe('replayWindow', () => {
  it('starts 10 s before lights out and ends 10 s after the last lap anyone finishes', () => {
    // Car 3 finishes its second lap 82 s after lights out
    expect(window).toEqual({ t0: at(-10), lightsOut: LIGHTS_OUT, end: at(92) });
  });

  it('falls back to the first position change after the session start without lap 1', () => {
    const noLapOne = laps.filter(lap => lap.lapNumber > 1);
    const changes = [...positions, { time: at(-1), driverNumber: 1, position: 1 }];

    expect(replayWindow({ laps: noLapOne, positions: changes, sessionStart: at(-2) })).toEqual({
      t0: at(-11),
      lightsOut: at(-1),
      end: at(92)
    });
    expect(() => replayWindow({ laps: [], positions, sessionStart: at(-2) })).toThrow();
  });
});

describe('buildReplayTimeline', () => {
  it('describes the race in whole seconds from t0', () => {
    expect(timeline).toMatchObject({
      version: REPLAY_VERSION,
      sessionKey: 1,
      t0: new Date(at(-10)).toISOString(),
      duration: 102,
      lightsOut: 10,
      totalLaps: 3,
      positionQuality: 'good',
      // Flag at car 1's finish, 60.2 s after lights out
      chequered: 702
    });
    expect(timeline.track.length).toBe(outline.length);
  });

  it('counts laps from the lap data when the winner’s result has no lap count', () => {
    const noLapCount = results.map(result => ({ ...result, laps: 0 }));

    expect(buildReplayTimeline({ ...inputs, results: noLapCount }).totalLaps).toBe(3);
  });

  it('lists each car once, with a ring for a team’s second car and a fallback colour', () => {
    expect(timeline.drivers.map(d => [d.number, d.code, d.marker, d.colour])).toEqual([
      [1, 'AAA', 'solid', '#FF0000'],
      [2, 'BBB', 'ring', '#FF0000'],
      [3, 'CCC', 'solid', FALLBACK_TEAM_COLOUR]
    ]);
  });

  it('gives each car its surname, from OpenF1’s last name or the full name', () => {
    expect(timeline.drivers.map(d => [d.name, d.surname])).toEqual([
      ['Alice Alpha', 'Alpha'],
      ['Bob De Bravo', 'De Bravo'],
      ['Cat Charlie', 'Charlie']
    ]);
  });

  it('delta-encodes whole metres once a second, ending a retired car early', () => {
    const car1 = deltaDecode(timeline.progress[1]);
    const car2 = deltaDecode(timeline.progress[2]);

    expect(car1).toHaveLength(103);
    expect(timeline.progress[1].every(Number.isInteger)).toBe(true);
    expect(car1[tenths(30) / 10]).toBeCloseTo(1490, -2);
    expect(car2).toHaveLength(45);
  });

  it('gives each lap start in tenths', () => {
    // Car 1 crosses the line 20.2 s and 40.2 s after lights out
    expect(timeline.laps[1]).toEqual([tenths(0), tenths(20.2), tenths(40.2)]);
    expect(timeline.laps[2]).toHaveLength(2);
  });

  it('starts positions with the grid, then each change', () => {
    expect(timeline.positions).toEqual([
      [0, 1, 1],
      [0, 2, 2],
      [0, 3, 3],
      [tenths(45), 3, 2],
      [tenths(45), 2, 3]
    ]);
  });

  describe('with a burst of false positions', () => {
    // Six cars that the location keeps in number order; 10 s after lights out OpenF1 puts car 1
    // fourth for 1.5 s
    const sixCars = (positionQuality: ReplayInputs['positionQuality']) =>
      buildReplayTimeline({
        ...inputs,
        drivers: [1, 2, 3, 4, 5, 6].map(n => ({ ...drivers[0], driverNumber: n, code: `C${n}` })),
        progress: Object.fromEntries(
          [1, 2, 3, 4, 5, 6].map(n => [
            n,
            Array.from({ length: 103 }, (_, second) => Math.max(second - 10, 0) * (60 - n))
          ])
        ),
        positions: [
          ...[1, 2, 3, 4, 5, 6].map(n => ({ time: at(-5), driverNumber: n, position: n })),
          ...[1, 2, 3, 4].map(n => ({
            time: at(10),
            driverNumber: n,
            position: n === 1 ? 4 : n - 1
          })),
          ...[1, 2, 3, 4].map(n => ({ time: at(11.5), driverNumber: n, position: n }))
        ],
        pits: [],
        raceControl: [],
        positionQuality
      }).positions;
    const grid = [1, 2, 3, 4, 5, 6].map(n => [0, n, n]);

    it('drops them when the location is good', () => {
      expect(sixCars('good')).toEqual(grid);
    });

    it('keeps them as reported when the location is approximate', () => {
      expect(sixCars('approximate')).toHaveLength(14);
    });
  });

  it('samples the gap to the leader every 4 s: tenths, laps down as negatives', () => {
    const { step } = timeline.gaps;
    const values = decodeGaps(timeline.gaps.values);
    const at4s = (seconds: number) => (seconds + 10) / 4;

    expect(step).toBe(40);
    expect(values[1][at4s(6)]).toBe(0);
    expect(values[2][at4s(6)]).toBe(12);
    // Car 2 has no gap once it has retired
    expect(values[2][at4s(50)]).toBeNull();
    expect(values[3][at4s(6)]).toBeNull();
    expect(values[3][at4s(50)]).toBe(300);
    expect(values[3][at4s(70)]).toBe(-1);
  });

  it('samples OpenF1’s interval to the car ahead on the same steps and in the same units', () => {
    const values = decodeGaps(timeline.gaps.values);
    const intervals = decodeGaps(timeline.gaps.intervals);
    const at4s = (seconds: number) => (seconds + 10) / 4;

    expect(Object.keys(intervals)).toEqual(Object.keys(values));
    expect(intervals[1][at4s(6)]).toBe(0);
    expect(intervals[2][at4s(6)]).toBe(12);
    expect(intervals[2][at4s(50)]).toBeNull();
    expect(intervals[3][at4s(6)]).toBeNull();
    expect(intervals[3][at4s(50)]).toBe(300);
    // A lapped car's interval stays a time until OpenF1 says "+1 LAP"
    expect(intervals[3][at4s(70)]).toBe(71);
    expect(intervals[3][at4s(78)]).toBe(-1);
  });

  it('fills open stint ranges and drops pit stops without a lane time', () => {
    expect(timeline.stints).toEqual([
      [1, 1, 3, 'medium'],
      [3, 1, 1, 'soft'],
      [3, 2, 3, 'hard']
    ]);
    expect(timeline.pits).toEqual([[3, tenths(40), 205]]);
  });

  it('marks the VSC and orders the classification', () => {
    expect(timeline.trackStatus).toEqual([[tenths(20), tenths(30), 'vsc']]);
    expect(timeline.classification).toEqual([
      { driver: 1, position: 1, status: 'finished' },
      { driver: 3, position: 2, status: 'finished' },
      { driver: 2, position: null, status: 'dnf' }
    ]);
  });
});
