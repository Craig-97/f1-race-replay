import { Lap, RaceControlMessage } from '~/lib/replay/inputs';
import { bestTimes } from './bestTimes';
import { lapDeletions } from './deletions';

const lap = (lapNumber: number, duration: number): Lap => ({
  driverNumber: 1,
  lapNumber,
  startTime: lapNumber * 100_000,
  duration,
  sectors: [null, null, null],
  isPitOutLap: false
});
const laps = [lap(1, 90), lap(2, 80.5), lap(3, 82), lap(4, 79)];

const says = (time: number, message: string): RaceControlMessage =>
  ({ time, message, category: 'Other', flag: null, scope: null }) as RaceControlMessage;

describe('lapDeletions', () => {
  it.each([
    {
      by: 'its time',
      message: 'CAR 1 (VER) TIME 1:20.500 DELETED - DOUBLE YELLOW AT TURN 12',
      expected: 2
    },
    {
      by: 'its number',
      message: 'CAR 1 (VER) LAP DELETED - TRACK LIMITS AT TURN 9 LAP 3 16:03:35 (PIT)',
      expected: 3
    },
    {
      by: 'neither: the last one finished',
      message: 'CAR 1 (VER) LAP DELETED - DOUBLE YELLOW AT TURN 12',
      expected: 3
    }
  ])('finds the lap by $by', ({ message, expected }) => {
    expect(lapDeletions([says(400_000, message)], laps)).toEqual([
      { time: 400_000, driver: 1, lap: expected }
    ]);
  });

  it('forgets a deletion that was taken back', () => {
    const messages = [
      says(400_000, 'CAR 1 (VER) TIME 1:20.500 DELETED - TRACK LIMITS AT TURN 9 LAP 2 16:18:19'),
      says(500_000, 'CAR 1 (VER) TIME 1:20.500 WILL BE REINSTATED')
    ];
    expect(lapDeletions(messages, laps)).toEqual([]);
  });

  it('ignores other messages, and drivers without laps', () => {
    const messages = [
      says(1, 'CAR 1 (VER) NOTED - IMPEDING'),
      says(2, 'CAR 99 (XXX) LAP DELETED - TRACK LIMITS AT TURN 9')
    ];
    expect(lapDeletions(messages, laps)).toEqual([]);
  });
});

describe('bestTimes', () => {
  const options = { start: 0, settled: 1_000_000, deletions: [], official: () => 0 };

  it('has each improvement at the end of its lap', () => {
    expect(bestTimes(laps, options)).toEqual([
      { time: 190_000, driver: 1, best: 90_000 },
      { time: 280_500, driver: 1, best: 80_500 },
      { time: 479_000, driver: 1, best: 79_000 }
    ]);
  });

  it('counts a lap until it is deleted, then goes back to the best one left', () => {
    const deletions = [{ time: 600_000, driver: 1, lap: 4 }];
    expect(bestTimes(laps, { ...options, deletions }).slice(-2)).toEqual([
      { time: 479_000, driver: 1, best: 79_000 },
      { time: 600_000, driver: 1, best: 80_500 }
    ]);
  });

  it('has no time again when the only lap is deleted', () => {
    const deletions = [{ time: 200_000, driver: 1, lap: 1 }];
    expect(bestTimes([lap(1, 90)], { ...options, deletions })).toEqual([
      { time: 190_000, driver: 1, best: 90_000 },
      { time: 200_000, driver: 1, best: null }
    ]);
  });

  it('leaves out laps deleted before they ended, from the garage, or quicker than the official time', () => {
    const early = [{ time: 150_000, driver: 1, lap: 1 }];
    expect(bestTimes([lap(1, 90)], { ...options, deletions: early })).toEqual([]);
    expect(bestTimes([{ ...lap(1, 90), isPitOutLap: true }], options)).toEqual([]);
    expect(bestTimes([lap(1, 90)], { ...options, official: () => 91_000 })).toEqual([]);
    expect(bestTimes([lap(1, 90)], { ...options, official: () => null })).toEqual([]);
  });
});
