import { decodeTimeline } from './decode';
import { currentTyreAge, driverLapsAt } from './driverLaps';
import { towerAt } from './tower';
import { ReplayTimeline } from './types';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const rowAt = (
  time: number,
  { driver, changes }: { driver: number; changes?: Partial<ReplayTimeline> }
) =>
  towerAt(decodeTimeline({ ...sampleTimeline, ...changes }), time).rows.find(
    row => row.driver === driver
  )!;

describe('tyre age', () => {
  it.each([
    [0, 0],
    [39, 0],
    [40, 1],
    [70, 2],
    // The last lap is over: 10 s after it began
    [79.9, 2],
    [80, 3]
  ])('at %d s car 1 has done %d laps on its tyre', (time, age) => {
    expect(rowAt(time, { driver: 1 }).tyreAge).toBe(age);
  });

  it('starts again at the new tyre’s age after a stop', () => {
    expect(rowAt(44, { driver: 3 }).tyreAge).toBe(0);
    expect(rowAt(46, { driver: 3 }).tyreAge).toBe(3);
    expect(rowAt(81, { driver: 3 }).tyreAge).toBe(4);
  });

  it('is unknown without a stint or its age', () => {
    expect(rowAt(50, { driver: 4 }).tyreAge).toBeNull();
    const stints: ReplayTimeline['stints'] = [[1, 1, 3, 'medium', null]];
    expect(rowAt(50, { driver: 1, changes: { stints } }).tyreAge).toBeNull();
  });

  it('is the driver panel’s, throughout', () => {
    const timeline = decodeTimeline(sampleTimeline);
    for (let time = 0; time <= 100; time += 0.5) {
      const { rows, sectorsShown, clock } = towerAt(timeline, time);
      for (const { driver, status, tyreAge } of rows.filter(row => row.status === 'running')) {
        const laps = driverLapsAt(timeline, {
          driver,
          status,
          shown: sectorsShown,
          started: clock >= 0
        });
        expect(tyreAge, `car ${driver} at ${time}`).toBe(currentTyreAge(laps));
      }
    }
  });
});

describe('places', () => {
  it('are against the grid', () => {
    expect(rowAt(0, { driver: 3 }).places).toBe(0);
    expect(rowAt(35, { driver: 3 }).places).toBe(1);
    expect(rowAt(35, { driver: 2 }).places).toBe(-1);
  });

  it('are not gained on the grid from a car that never starts', () => {
    const progress = { ...sampleTimeline.progress, 2: [] };
    expect(rowAt(5, { driver: 3, changes: { progress } })).toMatchObject({
      position: 2,
      places: 0
    });
    expect(rowAt(15, { driver: 3, changes: { progress } }).places).toBe(1);
  });

  it('are unknown without a place on the grid', () => {
    const positions = sampleTimeline.positions.filter(([, driver]) => driver !== 4);
    expect(rowAt(35, { driver: 4, changes: { positions } }).places).toBeNull();
  });
});

describe('badges', () => {
  it('has the fastest lap on one car at most, moving with the record', () => {
    const holders = (time: number) =>
      towerAt(decodeTimeline(sampleTimeline), time)
        .rows.filter(row => row.fastest)
        .map(row => row.driver);
    expect(holders(39)).toEqual([]);
    // Car 1's laps are the first over and the quickest throughout
    expect(holders(40)).toEqual([1]);
    expect(holders(100)).toEqual([1]);
    // Car 3 beats it on its second lap
    const timeline = decodeTimeline({
      ...sampleTimeline,
      lapTimes: { ...sampleTimeline.lapTimes, 3: [[2, 5000]] }
    });
    expect(towerAt(timeline, 80).rows.filter(row => row.fastest)).toMatchObject([{ driver: 3 }]);
  });

  it('has a penalty from its message until the car leaves its next stop', () => {
    expect(rowAt(41, { driver: 3 }).penalty).toBeNull();
    expect(rowAt(42, { driver: 3 }).penalty).toBe('5s');
    expect(rowAt(54, { driver: 3 }).penalty).toBe('5s');
    expect(rowAt(55, { driver: 3 }).penalty).toBeNull();
  });

  it('has none for a car out of the race', () => {
    const changes: Partial<ReplayTimeline> = {
      raceControl: [
        [200, 'FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 2 (DB) - TRACK LIMITS'],
        [210, 'FIA STEWARDS: INCIDENT INVOLVING CAR 2 (DB) UNDER INVESTIGATION - SPEEDING']
      ],
      lapTimes: { ...sampleTimeline.lapTimes, 2: [[1, 1000]] }
    };
    expect(rowAt(45, { driver: 2, changes })).toMatchObject({
      penalty: '5s',
      investigated: true,
      fastest: true
    });
    expect(rowAt(60, { driver: 2, changes })).toMatchObject({
      status: 'out',
      penalty: null,
      investigated: false,
      fastest: false
    });
  });
});
