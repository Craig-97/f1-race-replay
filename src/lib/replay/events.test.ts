// @vitest-environment node
import { onTrackPasses, raceControlEvents, radioEvents } from './events';
import { Overtake, RaceControlMessage } from './inputs';
import { at, GMT_OFFSET, radio, window } from '~/test/fixtures/replayRace';

const message = (seconds: number, fields: Partial<RaceControlMessage>): RaceControlMessage => ({
  time: at(seconds),
  category: 'Other',
  flag: null,
  scope: null,
  message: 'MESSAGE',
  lapNumber: null,
  driverNumber: null,
  ...fields
});

describe('raceControlEvents', () => {
  it('keeps the story in order, without blue flags, cleared sectors or anything outside', () => {
    const events = raceControlEvents(
      [
        message(20, { message: ' SECOND ' }),
        message(5, { message: 'FIRST' }),
        message(6, { category: 'Flag', flag: 'BLUE', scope: 'Driver' }),
        message(7, { category: 'Flag', flag: 'CLEAR', scope: 'Sector' }),
        message(8, { category: 'Flag', flag: 'CLEAR', scope: 'Track', message: 'TRACK CLEAR' }),
        message(-60, { message: 'BEFORE' }),
        message(5000, { message: 'AFTER' })
      ],
      window
    );

    // Tenths from t0, 10 s before lights out
    expect(events).toEqual([
      [150, 'FIRST'],
      [180, 'TRACK CLEAR'],
      [300, 'SECOND']
    ]);
  });
});

describe('radioEvents', () => {
  it('dates a clip by the local time in its name, else by when it was published', () => {
    expect(radioEvents(radio, { window, gmtOffset: GMT_OFFSET })).toEqual([
      [250, 1, radio[0].url],
      [600, 3, radio[2].url]
    ]);
  });

  it.each([
    ['a time after it was published', '-04:00:00'],
    ['a time hours before it was published', '09:00:00']
  ])("doesn't trust %s", (_, gmtOffset) => {
    // Published 75 s after lights out
    expect(radioEvents([radio[0]], { window, gmtOffset })).toEqual([[850, 1, radio[0].url]]);
  });
});

describe('onTrackPasses', () => {
  const pass = (seconds: number, fields: Partial<Overtake> = {}): Overtake => ({
    time: at(seconds),
    driverNumber: 2,
    overtakenNumber: 1,
    position: 1,
    ...fields
  });
  const options = {
    t0: window.t0,
    from: 1000,
    chequered: 9000,
    // Car 2 is ahead of car 1 from 200 s after lights out
    positions: [
      [0, 1, 1],
      [0, 2, 2],
      [2100, 2, 1],
      [2100, 1, 2]
    ] as [number, number, number][],
    pits: [],
    trackStatus: [],
    retiredAt: new Map<number, number>()
  };

  it('keeps a pass that sticks', () => {
    expect(onTrackPasses([pass(200)], options)).toEqual([[2100, 2, 1, 1]]);
  });

  it.each([
    ['on the first lap', { from: 2200 }],
    ['after the flag', { chequered: 2000 }],
    ['under a Safety Car', { trackStatus: [[2000, 2500, 'sc'] as [number, number, 'sc']] }],
    [
      'of a car in the pits',
      { pits: [[1, 2200, 200, null] as [number, number, number, number | null]] }
    ],
    [
      'by a car just out of the pits',
      { pits: [[2, 2050, 200, null] as [number, number, number, number | null]] }
    ],
    ['of a car about to retire', { retiredAt: new Map([[1, 2500]]) }],
    ["that doesn't last", { positions: [...options.positions, [2150, 1, 1], [2150, 2, 2]] }]
  ])('leaves out a pass %s', (_, change) => {
    expect(
      onTrackPasses([pass(200)], { ...options, ...change } as Parameters<typeof onTrackPasses>[1])
    ).toEqual([]);
  });

  it('counts a pass OpenF1 lists twice once, but not a second one later', () => {
    expect(onTrackPasses([pass(200), pass(203), pass(400)], options).map(([time]) => time)).toEqual(
      [2100, 4100]
    );
  });
});
