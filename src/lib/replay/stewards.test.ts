import { investigatedAt, penaltyAt, stewardSpans } from './stewards';

const spansWith = (
  messages: [time: number, message: string][],
  stops: Parameters<typeof stewardSpans>[1]['stops']
) =>
  stewardSpans(
    messages.map(([time, message]) => ({ time, message })),
    { chequered: 5000, stops }
  );
const spans = (...messages: [time: number, message: string][]) => spansWith(messages, []);

const PENALTY = 'FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 4 (NOR) - TRACK LIMITS';
const SERVED =
  'FIA STEWARDS: PENALTY SERVED - 5 SECOND TIME PENALTY FOR CAR 4 (NOR) - TRACK LIMITS';
const LOOKED_AT =
  'FIA STEWARDS: TURN 4 INCIDENT INVOLVING CARS 4 (NOR) AND 81 (PIA) UNDER INVESTIGATION - CAUSING A COLLISION (15:53:37)';

describe('penalties', () => {
  it('wait from their message until served', () => {
    const { penalties } = spans([100, PENALTY], [200, SERVED]);
    const at = (time: number, driver = 4) => penaltyAt(penalties, { driver, time });
    expect(at(99)).toBeNull();
    expect(at(100)).toBe('5s');
    expect(at(100, 81)).toBeNull();
    expect(at(199)).toBe('5s');
    expect(at(200)).toBeNull();
  });

  it('wait until the flag when never served, and none come after it', () => {
    const { penalties } = spans([100, PENALTY], [5001, PENALTY]);
    expect(penalties).toHaveLength(1);
    expect(penaltyAt(penalties, { driver: 4, time: 4999 })).toBe('5s');
    expect(penaltyAt(penalties, { driver: 4, time: 5000 })).toBeNull();
  });

  it('end as the car leaves the stop they are served at', () => {
    const stop = (driver: number, from: number) => ({ driver, from, to: from + 25, stopped: 7 });
    // In the lane as it's given, another car's stop, then its own
    const stops = [stop(4, 90), stop(81, 150), stop(4, 300), stop(4, 900)];
    const end = (...messages: [number, string][]) => spansWith(messages, stops).penalties[0].to;
    expect(end([100, PENALTY])).toBe(325);
    expect(end([1000, PENALTY])).toBe(5000);
    // The message comes after the stop it is about, which may be a later one
    expect(end([100, PENALTY], [600, SERVED])).toBe(325);
    expect(end([100, PENALTY], [1200, SERVED])).toBe(925);
    // No stop before it: the message is all there is
    expect(end([100, PENALTY], [200, SERVED])).toBe(200);
  });

  it('add up, and serving one leaves the other', () => {
    const { penalties } = spans(
      [100, PENALTY],
      [150, 'FIA STEWARDS: 10 SECOND TIME PENALTY FOR CAR 4 (NOR) - CAUSING A COLLISION'],
      [
        200,
        'FIA STEWARDS: PENALTY SERVED - 10 SECOND TIME PENALTY FOR CAR 4 (NOR) - CAUSING A COLLISION'
      ]
    );
    expect(penaltyAt(penalties, { driver: 4, time: 160 })).toBe('15s');
    expect(penaltyAt(penalties, { driver: 4, time: 210 })).toBe('5s');
  });

  it.each([
    ['DRIVE THROUGH PENALTY FOR CAR 4 (NOR)', 'DT'],
    ['10 SECOND STOP/GO PENALTY FOR CAR 4 (NOR)', 'SG'],
    ['STOP-AND-GO PENALTY FOR CAR 4 (NOR)', 'SG']
  ])('%s is %s, ahead of a time penalty', (message, label) => {
    const { penalties } = spans([100, PENALTY], [100, `FIA STEWARDS: ${message} - SPEEDING`]);
    expect(penaltyAt(penalties, { driver: 4, time: 100 })).toBe(label);
  });
});

describe('investigations', () => {
  const open = (time: number, messages: [number, string][]) => {
    const { investigations } = spans(...messages);
    return [4, 81].filter(driver => investigatedAt(investigations, { driver, time }));
  };

  it('cover every car named', () => {
    expect(open(99, [[100, LOOKED_AT]])).toEqual([]);
    expect(open(100, [[100, LOOKED_AT]])).toEqual([4, 81]);
  });

  it.each([
    ['nothing further', 'REVIEWED NO FURTHER INVESTIGATION'],
    ['a wait until after the race', 'WILL BE INVESTIGATED AFTER THE RACE']
  ])('end for all with %s', (_what, decision) => {
    const message = `FIA STEWARDS: TURN 4 INCIDENT INVOLVING CARS 4 (NOR) AND 81 (PIA) ${decision} - CAUSING A COLLISION`;
    expect(
      open(200, [
        [100, LOOKED_AT],
        [200, message]
      ])
    ).toEqual([]);
  });

  it('end for all with a penalty for one', () => {
    const penalty = 'FIA STEWARDS: 10 SECOND TIME PENALTY FOR CAR 81 (PIA) - CAUSING A COLLISION';
    expect(
      open(200, [
        [100, LOOKED_AT],
        [200, penalty]
      ])
    ).toEqual([]);
  });

  it('end for every car when an update has since named another', () => {
    // Miami 2026, lap 9
    const incident = 'TURN 17 INCIDENT INVOLVING';
    const messages: [number, string][] = [
      [100, `FIA STEWARDS: ${incident} CAR 4 (NOR) UNDER INVESTIGATION - CAUSING A COLLISION`],
      [
        200,
        `FIA STEWARDS: UPDATE: ${incident} CARS 81 (PIA) AND 4 (NOR) UNDER INVESTIGATION - CAUSING A COLLISION`
      ],
      [
        300,
        `FIA STEWARDS: ${incident} CARS 81 (PIA) AND 4 (NOR) WILL BE INVESTIGATED AFTER THE RACE - CAUSING A COLLISION`
      ]
    ];
    expect(open(299, messages)).toEqual([4, 81]);
    expect(open(300, messages)).toEqual([]);
  });

  it('move to the right cars with a correction', () => {
    // 2025, session 9920: Russell was named by mistake
    const incident = (cars: string) =>
      `TURN 3 INCIDENT INVOLVING CARS ${cars} UNDER INVESTIGATION - CAUSING A COLLISION`;
    const messages: [number, string][] = [
      [100, `FIA STEWARDS: ${incident('4 (NOR) AND 16 (LEC)')}`],
      [150, `FIA STEWARDS: CORRECTION:: ${incident('81 (PIA) AND 16 (LEC)')}`]
    ];
    expect(open(149, messages)).toEqual([4]);
    expect(open(150, messages)).toEqual([81]);
  });

  it('end with a penalty in other words', () => {
    const penalty =
      'FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 4 (NOR) - MORE THAN ONE CHANGE OF DIRECTION';
    expect(
      open(200, [
        [100, LOOKED_AT],
        [200, penalty]
      ])
    ).toEqual([]);
  });

  it('stay open through a decision about something else', () => {
    expect(
      open(200, [
        [100, LOOKED_AT],
        [200, PENALTY]
      ])
    ).toEqual([4, 81]);
  });

  it('end by themselves when no decision is ever announced', () => {
    expect(open(1599, [[100, LOOKED_AT]])).toEqual([4, 81]);
    expect(open(1600, [[100, LOOKED_AT]])).toEqual([]);
  });
});
