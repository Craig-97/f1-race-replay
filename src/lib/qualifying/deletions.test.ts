import { Lap, RaceControlMessage } from '~/lib/replay/inputs';
import { bestTimes } from './bestTimes';
import { lapDeletions } from './deletions';
import { recordedInputs, RecordedSession } from '~/test/qualifying';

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
      expected: 2
    },
    {
      by: 'neither: the last one finished',
      message: 'CAR 1 (VER) LAP DELETED - DOUBLE YELLOW AT TURN 12',
      expected: 3
    }
  ])('finds the lap by $by', ({ message, expected }) => {
    expect(lapDeletions([says(400_000, message)], { laps, official: () => [] })).toEqual([
      { time: 400_000, driver: 1, lap: expected, until: null }
    ]);
  });

  it('knows when a deletion was taken back', () => {
    const messages = [
      says(400_000, 'CAR 1 (VER) TIME 1:20.500 DELETED - TRACK LIMITS AT TURN 9 LAP 2 16:18:19'),
      says(500_000, 'CAR 1 (VER) TIME 1:20.500 WILL BE REINSTATED')
    ];
    expect(lapDeletions(messages, { laps, official: () => [] })).toEqual([
      { time: 400_000, driver: 1, lap: 2, until: 500_000 }
    ]);
  });

  it('never deletes an official time for good, and takes the lap under way for the next lap', () => {
    const official = () => [82_000];
    const yellow = [says(400_000, 'CAR 1 (VER) LAP DELETED - DOUBLE YELLOW AT TURN 9')];
    expect(lapDeletions(yellow, { laps, official })).toEqual([]);
    const next = [says(410_000, 'CAR 1 (VER) LAP DELETED - TRACK LIMITS AT TURN 9 (NEXT LAP PIT)')];
    expect(lapDeletions(next, { laps, official })).toEqual([
      { time: 410_000, driver: 1, lap: 4, until: null }
    ]);
  });

  it('ignores other messages, and drivers without laps', () => {
    const messages = [
      says(1, 'CAR 1 (VER) NOTED - IMPEDING'),
      says(2, 'CAR 99 (XXX) LAP DELETED - TRACK LIMITS AT TURN 9')
    ];
    expect(lapDeletions(messages, { laps, official: () => [] })).toEqual([]);
  });
});

/*
 * Race control counts one lap more than OpenF1: its "LAP 3" is OpenF1's lap 2. Every recorded
 * message that gives the time as well as the number shows it
 */
describe('the lap a recorded message names', () => {
  const recorded = (name: RecordedSession) => {
    const inputs = recordedInputs(name);
    return {
      ...inputs,
      deletions: lapDeletions(inputs.raceControl, { laps: inputs.laps, official: () => [] })
    };
  };
  const lapsOf = (name: RecordedSession, driver: number) =>
    recorded(name)
      .deletions.filter(gone => gone.driver === driver)
      .map(gone => gone.lap);

  it.each<RecordedSession>(['saoPaulo2024', 'monaco2024', 'british2026'])(
    'is one before its number in %s, going by the times given with it',
    name => {
      const { raceControl, laps: own } = recorded(name);
      const offsets = raceControl.flatMap(({ message }) => {
        const match = /^CAR (\d+) .*TIME (\d+):(\d+\.\d+) DELETED.* LAP (\d+)/.exec(message);
        if (!match) return [];
        const [driver, minutes, seconds, number] = match.slice(1).map(Number);
        const timed = own.find(
          ({ driverNumber, duration }) =>
            driverNumber === driver && Math.abs((duration ?? 0) - minutes * 60 - seconds) < 0.0005
        );
        return timed ? number - timed.lapNumber : [];
      });
      expect(offsets.length).toBeGreaterThan(5);
      expect(new Set(offsets)).toEqual(new Set([1]));
    }
  );

  it('is found the same way when the message has no time', () => {
    // "LAP 3 16:03:35 (PIT)": Alonso was on OpenF1's lap 2, 15:02:42 to 15:04:23 UTC
    expect(lapsOf('british2026', 14)).toContain(2);
    expect(lapsOf('british2026', 14)).not.toContain(3);
    // "LAP 29 9:11:25 (PIT)", with no such lap in OpenF1's: his lap 28
    expect(lapsOf('saoPaulo2024', 81)).toEqual([10, 28]);
  });

  it('leaves the next lap counting: Norris, Singapore 2026', () => {
    const start = Date.parse('2026-10-10T13:31:22.020Z');
    const outLap = { ...lap(1, 0), startTime: start, duration: null, isPitOutLap: true };
    const valid = { ...lap(2, 94.23), startTime: Date.parse('2026-10-10T13:33:27.015Z') };
    const own = [outLap, valid];
    const deletions = lapDeletions(
      [
        says(
          Date.parse('2026-10-10T13:33:57Z'),
          'CAR 1 (NOR) LAP DELETED - DOUBLE YELLOW AT TURN 11 LAP 2 21:32:34'
        )
      ],
      { laps: own, official: () => [92_775] }
    );
    const settled = start + 1_000_000;
    const times = bestTimes(own, { start, settled, deletions, official: () => 92_775 });
    expect(times.map(({ best }) => best)).toEqual([94_230]);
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
    const deletions = [{ time: 600_000, driver: 1, lap: 4, until: null }];
    expect(bestTimes(laps, { ...options, deletions }).slice(-2)).toEqual([
      { time: 479_000, driver: 1, best: 79_000 },
      { time: 600_000, driver: 1, best: 80_500 }
    ]);
  });

  it('counts a lap again from when it was given back', () => {
    const deletions = [{ time: 200_000, driver: 1, lap: 1, until: 250_000 }];
    expect(bestTimes([lap(1, 90)], { ...options, deletions })).toEqual([
      { time: 190_000, driver: 1, best: 90_000 },
      { time: 200_000, driver: 1, best: null },
      { time: 250_000, driver: 1, best: 90_000 }
    ]);
  });

  it('has no time again when the only lap is deleted', () => {
    const deletions = [{ time: 200_000, driver: 1, lap: 1, until: null }];
    expect(bestTimes([lap(1, 90)], { ...options, deletions })).toEqual([
      { time: 190_000, driver: 1, best: 90_000 },
      { time: 200_000, driver: 1, best: null }
    ]);
  });

  it('leaves out laps deleted before they ended, from the garage, or quicker than the official time', () => {
    const early = [{ time: 150_000, driver: 1, lap: 1, until: null }];
    expect(bestTimes([lap(1, 90)], { ...options, deletions: early })).toEqual([]);
    expect(bestTimes([{ ...lap(1, 90), isPitOutLap: true }], options)).toEqual([]);
    expect(bestTimes([lap(1, 90)], { ...options, official: () => 91_000 })).toEqual([]);
    expect(bestTimes([lap(1, 90)], { ...options, official: () => null })).toEqual([]);
  });
});
