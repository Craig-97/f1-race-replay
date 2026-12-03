// @vitest-environment node
import { decodeTimeline } from './decode';
import { trackStatusAt } from './status';
import { towerAt } from './tower';
import { ReplayTimeline } from './types';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

/* Edge cases around the tower, lap counter and status chip that the main suites don't pin down */

const decode = (changes: Partial<ReplayTimeline>) =>
  decodeTimeline({ ...sampleTimeline, ...changes });

describe('towerAt edges', () => {
  const timeline = decodeTimeline(sampleTimeline);

  it('shows the finished race at exactly the end: classification, last lap, chequered', () => {
    const view = towerAt(timeline, timeline.duration);

    expect(view).toMatchObject({ lap: 3, trackStatus: 'chequered', clock: 90 });
    expect(view.rows.map(r => [r.driver, r.status])).toEqual([
      [1, 'running'],
      [3, 'running'],
      [2, 'out'],
      [4, 'dsq']
    ]);
    // Retired and disqualified cars carry no timing
    expect(view.rows.filter(r => r.status !== 'running').every(r => r.gap === null)).toBe(true);
  });

  it('shows the grid at exactly the start, with nothing retired or in the pit lane', () => {
    const view = towerAt(timeline, 0);

    expect(view.rows.map(r => r.status)).toEqual(['running', 'running', 'running', 'running']);
    expect(view.clock).toBe(-10);
  });

  it('keeps the lap counter on the last lap from its start through the flag', () => {
    expect(towerAt(timeline, 69.9).lap).toBe(2);
    expect(towerAt(timeline, 70).lap).toBe(3);
    expect(towerAt(timeline, 99.9).lap).toBe(3);
  });

  it('lists a car with no position samples at all last, still running', () => {
    const withoutCar4 = decode({ positions: sampleTimeline.positions.filter(p => p[1] !== 4) });

    const view = towerAt(withoutCar4, 5);

    expect(view.rows.map(r => r.driver)).toEqual([1, 2, 3, 4]);
    expect(view.rows[3]).toMatchObject({ driver: 4, position: 4, status: 'running' });
  });

  it('puts a car whose first position arrives late (a pit-lane start) behind the grid, then in place', () => {
    // Car 1 reports nothing until 20 s, then takes P1 back
    const lateStart = decode({
      positions: [
        [0, 2, 1],
        [0, 3, 2],
        [0, 4, 3],
        [200, 1, 1],
        [200, 2, 2],
        [200, 3, 3],
        [200, 4, 4]
      ]
    });

    expect(towerAt(lateStart, 5).rows.map(r => r.driver)).toEqual([2, 3, 4, 1]);
    expect(towerAt(lateStart, 20).rows.map(r => r.driver)).toEqual([1, 2, 3, 4]);
  });

  it('turns "+1 Lap" back into a time when a lapped car unlaps itself', () => {
    // Car 3 is a lap down from 40 s; at 60 s (the 16th gap value) it is 3.0 s behind the leader
    const fromSixty = (series: (number | null)[]) =>
      series.map((value, index) => (index >= 15 ? 30 : value));
    const unlapped = {
      ...timeline,
      gaps: { ...timeline.gaps, 3: fromSixty(timeline.gaps[3]) },
      intervals: { ...timeline.intervals, 3: fromSixty(timeline.intervals[3]) }
    };
    const row3 = (time: number) => towerAt(unlapped, time).rows.find(r => r.driver === 3)!;

    // Car 3 pits 45 s to 55 s, so read it on either side of that
    expect(row3(44).gap).toEqual({ laps: 1 });
    expect(row3(58).gap).toEqual({ laps: 1 });
    expect(row3(60)).toMatchObject({ gap: { seconds: 3 }, interval: { seconds: 3 } });
  });

  it('keeps a retired car at the bottom for the rest of the race, in any order of reports', () => {
    for (const time of [50.1, 60, 79.9]) {
      const rows = towerAt(timeline, time).rows;
      expect(rows.at(-1)).toMatchObject({ driver: 2, status: 'out' });
    }
  });
});

describe('trackStatusAt edges', () => {
  it('shows a short virtual Safety Car for exactly its span (to is exclusive)', () => {
    // A 2 s VSC, like Mexico City's laps 70-71
    const vsc = decode({ trackStatus: [[600, 620, 'vsc']] });

    expect(trackStatusAt(vsc, 59.9)).toBe('green');
    expect(trackStatusAt(vsc, 60)).toBe('vsc');
    expect(trackStatusAt(vsc, 61.9)).toBe('vsc');
    expect(trackStatusAt(vsc, 62)).toBe('green');
  });

  it('shows a red flag called under a Safety Car, then the Safety Car again when it lifts', () => {
    // Like São Paulo 2024: SC 20-60 s with a red flag 30-40 s inside it
    const messy = decode({
      trackStatus: [
        [200, 600, 'sc'],
        [300, 400, 'red']
      ]
    });

    expect(trackStatusAt(messy, 25)).toBe('sc');
    expect(trackStatusAt(messy, 35)).toBe('red');
    expect(trackStatusAt(messy, 40)).toBe('sc');
    expect(trackStatusAt(messy, 60)).toBe('green');
  });

  it('is the chequered flag from its moment, even inside a status period', () => {
    const late = decode({ trackStatus: [[700, 900, 'sc']] });

    expect(trackStatusAt(late, 79.9)).toBe('sc');
    expect(trackStatusAt(late, 80)).toBe('chequered');
  });
});
