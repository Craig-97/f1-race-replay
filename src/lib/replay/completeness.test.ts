// @vitest-environment node
import { findDataProblems, lapPositionRate } from './completeness';
import { laps, results, stints } from '~/test/fixtures/replayRace';

const freshRates = { 1: 3.7, 2: 3.7, 3: 3.7 };

describe('findDataProblems', () => {
  it('passes a complete race (the fixture has a pit stop with no lane time)', () => {
    expect(
      findDataProblems({ results, laps, stints, positionRates: freshRates, settling: true })
    ).toEqual([]);
  });

  it('flags a finisher without laps up to its classified count, and a race with no winner', () => {
    const missingLap = laps.filter(lap => !(lap.driverNumber === 3 && lap.lapNumber === 2));
    const noWinner = results.map(result => ({ ...result, position: null }));

    expect(
      findDataProblems({
        results,
        laps: missingLap,
        stints,
        positionRates: freshRates,
        settling: false
      })
    ).toEqual(['car 3: laps up to 1 of 2']);
    expect(
      findDataProblems({
        results: noWinner,
        laps,
        stints,
        positionRates: freshRates,
        settling: false
      })
    ).toEqual(['no winner in the results']);
  });

  it('flags a race with no lap count and no timed laps', () => {
    const noLapCounts = results.map(result => ({ ...result, laps: 0 }));
    const untimed = laps.map(lap => ({ ...lap, duration: null }));

    expect(
      findDataProblems({
        results: noLapCounts,
        laps: untimed,
        stints,
        positionRates: freshRates,
        settling: false
      })
    ).toEqual(['no lap count and no timed laps']);
    expect(
      findDataProblems({
        results: noLapCounts,
        laps,
        stints,
        positionRates: freshRates,
        settling: false
      })
    ).toEqual([]);
  });

  it('flags stale or missing location for finishers only while the race is settling', () => {
    const positionRates = { 1: 0.4, 2: 0 };

    expect(findDataProblems({ results, laps, stints, positionRates, settling: true })).toEqual([
      'car 1: 0.4 fresh positions a second',
      'car 3: 0.0 fresh positions a second'
    ]);
    expect(findDataProblems({ results, laps, stints, positionRates, settling: false })).toEqual([]);
  });

  it('flags any car’s unknown tyre only while the race is settling', () => {
    // Car 2 retired: its tyres show in the tower too
    const unnamed = [
      ...stints.map(stint =>
        stint.driverNumber === 1 ? { ...stint, compound: 'unknown' as const } : stint
      ),
      { ...stints[0], driverNumber: 2, compound: 'unknown' as const }
    ];
    const check = (settling: boolean) =>
      findDataProblems({ results, laps, stints: unnamed, positionRates: freshRates, settling });

    expect(check(true)).toEqual(['2 stints with no tyre yet']);
    expect(check(false)).toEqual([]);
  });
});

describe('lapPositionRate', () => {
  const sample = (time: number, x: number) => ({ time, driverNumber: 1, x, y: 0, z: 0 });

  it('counts distinct positions a second inside the lap only', () => {
    // A position held for two samples counts once; samples outside the lap don't count
    const samples = [0, 1, 1, 2, 3].map((x, index) => sample(index * 500, x));
    const outside = [sample(-500, 9), sample(2500, 9)];

    expect(
      lapPositionRate([outside[0], ...samples, outside[1]], { startTime: 0, duration: 2 })
    ).toBe(2);
  });
});
