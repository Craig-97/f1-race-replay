import { ClockState, garageTimes } from './garage';

const LENGTH = 5000;
const still = (seconds: number, at: number) => Array.from({ length: seconds }, () => at);
const driving = ({ from, metres }: { from: number; metres: number }) =>
  Array.from({ length: metres / 50 }, (_, index) => from + (index + 1) * 50);
const lapFrom = (start: number, metres = LENGTH) => driving({ from: start, metres });

// Three cars that stay in their garages
const others = Object.fromEntries([2, 3, 4].map(driver => [driver, still(300, 100)]));

const times = (series: number[], clockAt: (second: number) => ClockState = () => 'runs') =>
  garageTimes({ 1: series, ...others }, { length: LENGTH, clockAt }).slice(0, 1);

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
    expect(times(waiting, () => 'off')[0].stopped).toBeNull();
    const slow = [...still(60, 100), ...lapFrom(100, 2500), ...still(60, 2600), ...lapFrom(2600)];
    expect(times(slow)[0].stopped).toBeNull();
  });

  it('has a car as out that stopped just before a red flag and was pushed aside in it', () => {
    const pushed = [
      ...still(100, 0),
      ...lapFrom(0, 2500),
      ...still(20, 2500),
      ...lapFrom(2500, 100),
      ...still(200, 2600)
    ];
    // The clock stops as the car does
    expect(times(pushed, second => (second < 160 ? 'runs' : 'stopped'))[0].stopped).toBe(149);
    // Driven round under the red flag to wait at the pit exit
    const back = [...still(100, 0), ...lapFrom(0, 2500), ...still(200, 2500)];
    expect(times(back, second => (second < 110 ? 'runs' : 'stopped'))[0].stopped).toBeNull();
  });

  it('has a car that stops after the flag as out only if the next part goes on without it', () => {
    const crashed = [...still(60, 100), ...lapFrom(100, 2500), ...still(200, 2600)];
    const flag = (second: number) => second < 105 || second > 150;
    expect(times(crashed, second => (flag(second) ? 'runs' : 'off'))[0].stopped).toBe(109);
    expect(times(crashed, second => (second < 105 ? 'runs' : 'off'))[0].stopped).toBeNull();
  });

  it('finds the garages where the cars park most, not where they queue as it starts', () => {
    const queued = [
      ...still(20, 0),
      ...lapFrom(0),
      ...still(300, 5250),
      ...lapFrom(5250),
      ...still(300, 10250)
    ];
    const { garage, stopped } = times(queued)[0];
    expect(garage).toHaveLength(2);
    expect(stopped).toBeNull();
  });
});
