// @vitest-environment node
import { FALLBACK_TEAM_COLOUR } from '~/lib/season';
import { buildReplayTimeline, ReplayInputs } from './build';
import { decodeTimeline } from './decode';
import { driverLapsAt } from './driverLaps';
import { driverProgress } from './driverProgress';
import { deltaDecode, deltaDecodeGaps } from './encode';
import { Lap } from './inputs';
import { REPLAY_VERSION } from './types';
import { replayWindow } from './window';
import {
  at,
  drivers,
  GMT_OFFSET,
  intervals,
  lapsOf,
  laps,
  LIGHTS_OUT,
  outline,
  pits,
  overtakes,
  positions,
  raceControl,
  radio,
  resultOf,
  results,
  samplesOf,
  stints,
  weather,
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
  weather,
  radio,
  overtakes,
  gmtOffset: GMT_OFFSET,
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

    expect(
      replayWindow({ laps: noLapOne, positions: changes, raceControl: [], sessionStart: at(-2) })
    ).toEqual({
      t0: at(-11),
      lightsOut: at(-1),
      end: at(92)
    });
    expect(() =>
      replayWindow({ laps: [], positions, raceControl: [], sessionStart: at(-2) })
    ).toThrow();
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

  it('gives three sectors a lap in whole milliseconds, for the laps that have a start', () => {
    expect(timeline.sectors).toEqual({
      // No S1 on lap 1; the slow lap after the flag is left out
      1: [null, 8000, 6000, 6000, 8000, 6000, 6000, 8000, 6000],
      // Stopped on lap 2 after S1
      2: [7333, 8889, 6667, 6667, null, null],
      3: [14000, 16000, 12000, 12000, 16000, 12000]
    });
    Object.entries(timeline.sectors).forEach(([driver, sectors]) => {
      expect(sectors).toHaveLength(timeline.laps[Number(driver)].length * 3);
    });
  });

  it('lists only the lap times that aren’t the sum of their sectors', () => {
    // Car 1's lap 1 has no S1; car 2's last lap has neither a time nor all its sectors
    expect(timeline.lapTimes).toEqual({ 1: [[1, 20200]], 2: [], 3: [] });
  });

  it('lists a lap time a millisecond off its sectors, and an untimed lap with all three', () => {
    const changed = laps.map(lap => {
      if (lap.driverNumber !== 3) return lap;
      return lap.lapNumber === 1
        ? { ...lap, sectors: [14.0006, 16.0006, 11.9994] as typeof lap.sectors }
        : { ...lap, duration: null };
    });

    expect(buildReplayTimeline({ ...inputs, laps: changed }).lapTimes[3]).toEqual([
      [1, 42000],
      [2, null]
    ]);
  });

  it('fills open stint ranges, keeps the tyre age and drops pit stops without a lane time', () => {
    expect(timeline.stints).toEqual([
      [1, 1, 3, 'medium', 0],
      [3, 1, 1, 'soft', 0],
      [3, 2, 3, 'hard', 2]
    ]);
    expect(
      buildReplayTimeline({
        ...inputs,
        stints: [{ ...stints[0], tyreAgeAtStart: null }]
      }).stints
    ).toEqual([[1, 1, 3, 'medium', null]]);
    expect(timeline.pits).toEqual([[3, tenths(40), 205, 23]]);
  });

  it('keeps weather from the last reading at t0 to the end, in whole tenths and units', () => {
    expect(timeline.weather).toEqual([
      // The reading 70 s before lights out, moved to t0
      [0, 221, 274, 86, 14, 225, 0],
      // 359.6° rounds to north
      [tenths(50), 221, 274, 92, 14, 0, 1]
    ]);
  });

  it('starts the weather at the first reading when none is before t0, and is empty without any', () => {
    const later = weather.filter(reading => reading.time > window.t0);

    expect(
      buildReplayTimeline({ ...inputs, weather: later }).weather.map(([time]) => time)
    ).toEqual([tenths(50)]);
    expect(buildReplayTimeline({ ...inputs, weather: [] }).weather).toEqual([]);
  });

  describe('with laps OpenF1 doesn’t list', () => {
    // Car 1 runs six 20 s laps, each sector 5 s, 5 s and 10 s
    const sixLaps = Array.from({ length: 6 }, (_, index): Lap => ({
      driverNumber: 1,
      lapNumber: index + 1,
      startTime: at(index * 20),
      duration: 20,
      sectors: [5, 5, 10],
      isPitOutLap: false
    }));
    const raceOf = (carOne: Lap[]) =>
      buildReplayTimeline({
        ...inputs,
        laps: [...laps.filter(lap => lap.driverNumber !== 1), ...carOne],
        results: results.map(result => (result.position === 1 ? { ...result, laps: 6 } : result))
      });
    const without = (...missing: number[]) =>
      sixLaps.filter(lap => !missing.includes(lap.lapNumber));
    const blank = [null, null, null];
    const timed = [5000, 5000, 10000];

    it('keeps the laps after a missing one, its start from the lap before and its times blank', () => {
      const race = raceOf(without(4));

      expect(race.laps[1]).toEqual([0, 20, 40, 60, 80, 100].map(tenths));
      expect(race.sectors[1]).toEqual([...timed, ...timed, ...timed, ...blank, ...timed, ...timed]);
      expect(race.lapTimes[1]).toEqual([]);
    });

    it('spaces two missing laps in a row evenly', () => {
      const race = raceOf(without(3, 4));

      expect(race.laps[1]).toEqual([0, 20, 40, 60, 80, 100].map(tenths));
      expect(race.sectors[1].slice(6, 12)).toEqual([...blank, ...blank]);
    });

    it('estimates a listed lap without a start or a time before it from the laps either side', () => {
      const race = raceOf(
        sixLaps.map(lap => {
          if (lap.lapNumber === 3) return { ...lap, duration: null };
          return lap.lapNumber === 4 ? { ...lap, startTime: null } : lap;
        })
      );

      expect(race.laps[1]).toEqual([0, 20, 40, 60, 80, 100].map(tenths));
      expect(race.sectors[1].slice(9, 12)).toEqual(timed);
    });

    it('adds nothing after the last listed lap, as for a car that retired', () => {
      const race = raceOf(without(5, 6));

      expect(race.laps[1]).toEqual([0, 20, 40, 60].map(tenths));
      expect(race.sectors[1]).toHaveLength(12);
    });

    // QA: the laps either side don't agree with a 20 s lap, so only interpolation gives these
    it('puts a missing lap midway between its neighbours when the lap before has no time', () => {
      const race = raceOf(
        without(4)
          .map(lap => (lap.lapNumber === 3 ? { ...lap, duration: null } : lap))
          .map(lap => (lap.lapNumber >= 5 ? { ...lap, startTime: lap.startTime! + 4000 } : lap))
      );

      expect(race.laps[1]).toEqual([0, 20, 40, 62, 84, 104].map(tenths));
      expect(race.sectors[1].slice(9, 12)).toEqual(blank);
    });

    it('spaces two missing laps evenly when neither can be worked out from the lap before', () => {
      const race = raceOf(
        without(3, 4)
          .map(lap => (lap.lapNumber === 2 ? { ...lap, duration: null } : lap))
          .map(lap => (lap.lapNumber >= 5 ? { ...lap, startTime: lap.startTime! + 3000 } : lap))
      );

      expect(race.laps[1]).toEqual([0, 20, 41, 62, 83, 103].map(tenths));
    });

    it('starts a missing lap 1 at lights out, with blank times', () => {
      const race = raceOf(without(1));

      expect(race.laps[1]).toEqual([0, 20, 40, 60, 80, 100].map(tenths));
      expect(race.sectors[1].slice(0, 3)).toEqual(blank);
      expect(race.lapTimes[1]).toEqual([]);
    });

    // DC-04: 2023 São Paulo, a car out on lap 1 before the red flag, listed from the restart
    it('starts lap 1 at lights out when OpenF1 lists it from a red-flag restart', () => {
      const race = raceOf([{ ...sixLaps[0], startTime: at(1667), duration: null }]);

      expect(race.laps[1]).toEqual([0].map(tenths));
    });

    it('stops at the race’s last lap, though OpenF1 lists the slow lap after the flag', () => {
      const slowLap: Lap = {
        ...sixLaps[5],
        lapNumber: 7,
        startTime: at(120),
        duration: null,
        sectors: [null, null, null]
      };
      const race = raceOf([...without(4), slowLap]);

      expect(race.laps[1]).toEqual([0, 20, 40, 60, 80, 100].map(tenths));
      expect(race.sectors[1]).toHaveLength(18);
    });

    // QA: the final lap is missing but the slow lap after the flag shows the car finished it
    it('keeps a missing last lap when the slow lap after the flag is listed', () => {
      const slowLap: Lap = {
        ...sixLaps[5],
        lapNumber: 7,
        startTime: at(120),
        duration: null,
        sectors: [null, null, null]
      };
      const race = raceOf([...without(6), slowLap]);

      expect(race.laps[1]).toEqual([0, 20, 40, 60, 80, 100].map(tenths));
      expect(race.sectors[1].slice(15, 18)).toEqual(blank);
      // It ends where the slow lap starts, so it completes and nothing is left live after the flag
      expect(race.lapTimes[1]).toEqual([[6, 20_000]]);
      const decoded = decodeTimeline(race);
      const after = driverLapsAt(decoded, {
        driver: 1,
        shown: decoded.sectorEvents.length,
        status: 'running',
        started: true
      });
      expect(after.live).toBeNull();
      expect(after.laps[0]).toMatchObject({ lap: 6, time: { time: 20 } });
      expect(after.stints.at(-1)?.lastLap).toBe(6);
    });

    it('lists no lap time for a missing lap in the middle: it ends at the next lap’s start', () => {
      const race = raceOf(without(4));

      expect(race.lapTimes[1]).toEqual([]);
    });

    it('shows the missing lap as a blank row in the lap table, with its pit stop and the new tyre', () => {
      const race = buildReplayTimeline({
        ...inputs,
        laps: [...laps.filter(lap => lap.driverNumber !== 1), ...without(4)],
        results: results.map(result => (result.position === 1 ? { ...result, laps: 6 } : result)),
        stints: [
          ...stints.filter(stint => stint.driverNumber !== 1),
          { ...stints[0], lapEnd: 4 },
          { ...stints[0], stintNumber: 2, lapStart: 5, compound: 'hard', tyreAgeAtStart: 0 }
        ],
        // Into the lane 77 s after lights out, during lap 4 (60-80 s)
        pits: [{ time: at(79), driverNumber: 1, lapNumber: 4, laneDuration: 2, stopDuration: null }]
      });
      const decoded = decodeTimeline(race);
      const { laps: rows, stints: tyres } = driverLapsAt(decoded, {
        driver: 1,
        shown: decoded.sectorEvents.length,
        status: 'running',
        started: true
      });
      const empty = { time: null, mark: null };

      expect(rows.map(row => row.lap)).toEqual([6, 5, 4, 3, 2, 1]);
      expect(rows[2]).toEqual({
        lap: 4,
        sectors: [empty, empty, empty],
        time: empty,
        pitted: true
      });
      expect(rows[1].time?.time).toBe(20);
      expect(rows[0].sectors.map(cell => cell?.time)).toEqual([5, 5, 10]);
      expect(tyres.map(tyre => [tyre.compound, tyre.firstLap])).toEqual([
        ['medium', 1],
        ['hard', 5]
      ]);
    });
  });

  it('marks a Safety Car deployed before a wet start from lights out', () => {
    const race = buildReplayTimeline({
      ...inputs,
      raceControl: [
        ...raceControl,
        {
          ...raceControl[1],
          time: at(-300),
          message: 'SAFETY CAR DEPLOYED'
        },
        { ...raceControl[0], time: at(15), message: 'GREEN FLAG' }
      ]
    });

    expect(race.trackStatus).toEqual([
      [tenths(0), tenths(15), 'sc'],
      [tenths(20), tenths(30), 'vsc']
    ]);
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
