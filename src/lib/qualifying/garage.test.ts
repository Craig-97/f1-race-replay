import { garageTimes } from './garage';

const LENGTH = 5000;
const still = (seconds: number, at: number) => Array.from({ length: seconds }, () => at);
const driving = ({ from, metres }: { from: number; metres: number }) =>
  Array.from({ length: metres / 50 }, (_, index) => from + (index + 1) * 50);
const lapFrom = (start: number, metres = LENGTH) => driving({ from: start, metres });

const times = (series: number[], clockRuns = () => true) =>
  garageTimes({ 1: series }, { length: LENGTH, clockRuns });

describe('garageTimes', () => {
  it('has a car in the garage where it started, before and after its run', () => {
    const series = [...still(60, 100), ...lapFrom(100), ...still(60, 5100)];
    expect(times(series)).toEqual([
      {
        driver: 1,
        garage: [
          { from: 0, to: 59 },
          { from: 159, to: 219 }
        ],
        stopped: null
      }
    ]);
  });

  it('has a car that stops on track for good as stopped there', () => {
    const series = [...still(60, 100), ...lapFrom(100, 2500), ...still(200, 2600)];
    expect(times(series)[0]).toMatchObject({ garage: [{ from: 0, to: 59 }], stopped: 109 });
  });

  it('does not take a car waiting while the clock is stopped, or slowly for a gap, for a broken one', () => {
    const waiting = [...still(60, 100), ...lapFrom(100, 2500), ...still(200, 2600)];
    expect(times(waiting, () => false)[0].stopped).toBeNull();
    const slow = [...still(60, 100), ...lapFrom(100, 2500), ...still(60, 2600), ...lapFrom(2600)];
    expect(times(slow)[0].stopped).toBeNull();
  });
});
