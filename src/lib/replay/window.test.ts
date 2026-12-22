// @vitest-environment node
import { MissingDataError } from '~/lib/errors';
import { RaceControlMessage } from './inputs';
import { replayWindow } from './window';
import { at, laps, positions } from '~/test/fixtures/replayRace';

describe('replayWindow with too little data', () => {
  it('throws MissingDataError without lap or position data to find lights out', () => {
    const find = () =>
      replayWindow({
        laps: laps.map(lap => ({ ...lap, startTime: null })),
        positions: positions.map(change => ({ ...change, time: at(-7200) })),
        raceControl: [],
        sessionStart: at(-3600)
      });

    expect(find).toThrow(MissingDataError);
    expect(find).toThrow('no lap or position data to find lights out');
  });

  it('throws MissingDataError without a timed lap', () => {
    const find = () =>
      replayWindow({
        laps: laps.map(lap => ({ ...lap, duration: null })),
        positions,
        raceControl: [],
        sessionStart: at(-3600)
      });

    expect(find).toThrow(MissingDataError);
    expect(find).toThrow('no timed laps');
  });
});

describe('replayWindow when race control starts the session more than once', () => {
  const message = (time: string, fields: Partial<RaceControlMessage>): RaceControlMessage => ({
    time: Date.parse(time),
    category: 'SessionStatus',
    flag: null,
    scope: null,
    message: 'SESSION STARTED',
    lapNumber: null,
    driverNumber: null,
    ...fields
  });
  const started = (time: string) => message(time, {});
  const red = (time: string) =>
    message(time, { category: 'Flag', flag: 'RED', scope: 'Track', message: 'RED FLAG' });

  /* Lights out for a race whose lap 1 OpenF1 dates from `lapOne` */
  const lightsOut = (lapOne: string, raceControl: RaceControlMessage[]) => {
    const startTime = Date.parse(lapOne);
    const window = replayWindow({
      laps: [
        { ...laps[0], lapNumber: 1, startTime, duration: null },
        { ...laps[0], lapNumber: 2, startTime: startTime + 100_000, duration: 90 }
      ],
      positions: [],
      raceControl,
      sessionStart: startTime
    });
    expect(window.t0).toBe(window.lightsOut - 10_000);
    return new Date(window.lightsOut).toISOString();
  };

  // OpenF1's own times. The first two were red-flagged on lap 1 and restarted from the grid
  it.each([
    ['2024 Japan', '05:03:42', '05:04:24', '05:32:00'],
    ['2024 Monaco', '13:03:11', '13:04:08', '13:44:00']
  ])('starts %s at its start, not the restart lap 1 is dated from', (_race, ...times) => {
    const [start, flag, restart] = times.map(time => `2024-04-07T${time}.000Z`);
    expect(lightsOut(restart, [started(start), red(flag), started(restart)])).toBe(start);
  });

  it('keeps the lap-1 start of a race red-flagged after it', () => {
    const start = '2023-11-05T17:03:22.000Z';
    expect(
      lightsOut(start, [
        started(start),
        red('2023-11-05T17:06:35Z'),
        started('2023-11-05T17:33:00Z')
      ])
    ).toBe(start);
  });

  it('keeps the lap-1 start when the red flag came before the race began (2025 Belgium)', () => {
    const start = '2025-07-27T14:20:00.000Z';
    expect(lightsOut(start, [red('2025-07-27T13:01:58Z'), started(start)])).toBe(start);
  });

  it('keeps the lap-1 start when the session started long before it (2026 Mexico City)', () => {
    const start = '2026-11-01T20:03:25.000Z';
    expect(lightsOut(start, [started('2026-10-31T17:32:52Z'), started(start)])).toBe(start);
  });
});
