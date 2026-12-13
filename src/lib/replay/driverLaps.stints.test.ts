// @vitest-environment node
import { decodeTimeline } from './decode';
import { driverLapsAt } from './driverLaps';
import { towerAt } from './tower';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

describe('driverLapsAt stints, spoiler sweep', () => {
  it('never shows a stint begun after the driver’s current lap, and only the last is open', () => {
    for (let time = 0; time <= 100; time += 0.5) {
      const tower = towerAt(timeline, time);
      [1, 2, 3, 4].forEach(driver => {
        const result = driverLapsAt(timeline, {
          driver,
          shown: tower.sectorsShown,
          status: tower.rows.find(row => row.driver === driver)!.status,
          started: tower.clock >= 0
        });
        const lapNow = Math.max(result.laps.length + (result.live ? 1 : 0), 1);
        result.stints.forEach((stint, index) => {
          expect(stint.firstLap, `car ${driver} at ${time}`).toBeLessThanOrEqual(lapNow);
          if (stint.lastLap !== null) expect(stint.lastLap).toBeLessThanOrEqual(lapNow);
          if (index < result.stints.length - 1) expect(stint.lastLap).not.toBeNull();
        });
      });
    }
  });

  it('seeking back removes a later stint again', () => {
    const at = (time: number) => {
      const tower = towerAt(timeline, time);
      return driverLapsAt(timeline, {
        driver: 3,
        shown: tower.sectorsShown,
        status: 'running',
        started: true
      }).stints.length;
    };
    expect(at(60)).toBe(2);
    expect(at(30)).toBe(1);
  });
});
