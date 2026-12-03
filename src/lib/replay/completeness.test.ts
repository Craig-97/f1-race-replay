// @vitest-environment node
import { findDataProblems } from './completeness';
import { laps, results } from '~/test/fixtures/replayRace';

const freshRates = { 1: 3.7, 2: 3.7, 3: 3.7 };

describe('findDataProblems', () => {
  it('passes a complete race (the fixture has a pit stop with no lane time)', () => {
    expect(
      findDataProblems({ results, laps, positionRates: freshRates, requireFreshLocation: true })
    ).toEqual([]);
  });

  it('flags a finisher without laps up to its classified count, and a race with no winner', () => {
    const missingLap = laps.filter(lap => !(lap.driverNumber === 3 && lap.lapNumber === 2));
    const noWinner = results.map(result => ({ ...result, position: null }));

    expect(
      findDataProblems({
        results,
        laps: missingLap,
        positionRates: freshRates,
        requireFreshLocation: false
      })
    ).toEqual(['car 3: laps up to 1 of 2']);
    expect(
      findDataProblems({
        results: noWinner,
        laps,
        positionRates: freshRates,
        requireFreshLocation: false
      })
    ).toEqual(['no winner in the results']);
  });

  it('flags stale or missing location for finishers only while fresh location is required', () => {
    const positionRates = { 1: 0.4, 2: 0 };

    expect(findDataProblems({ results, laps, positionRates, requireFreshLocation: true })).toEqual([
      'car 1: 0.4 fresh positions a second',
      'car 3: 0.0 fresh positions a second'
    ]);
    expect(findDataProblems({ results, laps, positionRates, requireFreshLocation: false })).toEqual(
      []
    );
  });
});
