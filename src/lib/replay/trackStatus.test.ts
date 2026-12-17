// @vitest-environment node
import { RaceControlMessage } from './inputs';
import { trackStatusPeriods } from './trackStatus';

const message = (time: number, fields: Partial<RaceControlMessage>): RaceControlMessage => ({
  time,
  category: 'Other',
  flag: null,
  scope: null,
  message: '',
  lapNumber: null,
  driverNumber: null,
  ...fields
});
const safetyCar = (time: number, text: string) =>
  message(time, { category: 'SafetyCar', message: text });
const trackFlag = (time: number, flag: string) =>
  message(time, { category: 'Flag', flag, scope: 'Track', message: `${flag} FLAG` });

describe('trackStatusPeriods', () => {
  const window = { lightsOut: 1000, end: 10_000 };

  it('reads a wet race like 2024 São Paulo: VSC, SC, red flag, restart, SC', () => {
    const { periods, chequered } = trackStatusPeriods(
      [
        // A red flag still open at lights out: its end was missed, so it's dropped
        trackFlag(500, 'RED'),
        safetyCar(1500, 'VIRTUAL SAFETY CAR DEPLOYED'),
        safetyCar(1800, 'VIRTUAL SAFETY CAR ENDING'),
        safetyCar(2000, 'SAFETY CAR DEPLOYED'),
        // Neither starts nor ends a period
        safetyCar(2400, 'SAFETY CAR IN THIS LAP'),
        message(2450, { category: 'Flag', flag: 'YELLOW', scope: 'Sector', message: 'YELLOW' }),
        trackFlag(2500, 'RED'),
        message(4000, { category: 'SessionStatus', message: 'SESSION STARTED' }),
        safetyCar(5000, 'SAFETY CAR DEPLOYED'),
        trackFlag(6000, 'CLEAR'),
        trackFlag(9000, 'CHEQUERED'),
        // After the flag: ignored
        safetyCar(9500, 'SAFETY CAR DEPLOYED')
      ],
      window
    );

    expect(periods).toEqual([
      { from: 1500, to: 1800, kind: 'vsc' },
      { from: 2000, to: 2500, kind: 'sc' },
      { from: 2500, to: 4000, kind: 'red' },
      { from: 5000, to: 6000, kind: 'sc' }
    ]);
    expect(chequered).toBe(9000);
  });

  it('ends a Safety Car on a green flag and a VSC that becomes a Safety Car at the switch', () => {
    const { periods } = trackStatusPeriods(
      [
        safetyCar(1500, 'VIRTUAL SAFETY CAR DEPLOYED'),
        safetyCar(1700, 'SAFETY CAR DEPLOYED'),
        trackFlag(2000, 'GREEN')
      ],
      window
    );

    expect(periods).toEqual([
      { from: 1500, to: 1700, kind: 'vsc' },
      { from: 1700, to: 2000, kind: 'sc' }
    ]);
  });

  it('reads the 2026 wording, "VSC DEPLOYED" until "VSC ENDING"', () => {
    // 2026 Qatar (session 11428), laps 11-12
    const { periods } = trackStatusPeriods(
      [safetyCar(2000, 'VSC DEPLOYED'), safetyCar(2034, 'VSC ENDING')],
      window
    );

    expect(periods).toEqual([{ from: 2000, to: 2034, kind: 'vsc' }]);
  });

  it('ends a "VSC DEPLOYED" with no ENDING where the Safety Car takes over', () => {
    // 2026 Kuala Lumpur (session 11731), laps 43-51: VSC, then SC, then TRACK CLEAR
    const { periods } = trackStatusPeriods(
      [
        safetyCar(2000, 'VSC DEPLOYED'),
        safetyCar(2325, 'SAFETY CAR DEPLOYED'),
        safetyCar(3093, 'SAFETY CAR IN THIS LAP'),
        trackFlag(3239, 'CLEAR')
      ],
      window
    );

    expect(periods).toEqual([
      { from: 2000, to: 2325, kind: 'vsc' },
      { from: 2325, to: 3239, kind: 'sc' }
    ]);
  });

  it('carries a Safety Car deployed before a wet start into the race from lights out', () => {
    const ended = trackStatusPeriods(
      [
        safetyCar(400, 'SAFETY CAR DEPLOYED'),
        safetyCar(2500, 'SAFETY CAR IN THIS LAP'),
        trackFlag(3000, 'GREEN')
      ],
      window
    );
    const neverEnded = trackStatusPeriods(
      [safetyCar(400, 'SAFETY CAR DEPLOYED'), trackFlag(9000, 'CHEQUERED')],
      window
    );

    expect(ended.periods).toEqual([{ from: 1000, to: 3000, kind: 'sc' }]);
    expect(neverEnded).toEqual({
      periods: [{ from: 1000, to: 9000, kind: 'sc' }],
      chequered: 9000
    });
  });

  it('carries a VSC open at lights out, and drops a period that ended before it', () => {
    const { periods } = trackStatusPeriods(
      [
        trackFlag(100, 'RED'),
        trackFlag(300, 'GREEN'),
        safetyCar(600, 'VIRTUAL SAFETY CAR DEPLOYED'),
        safetyCar(1200, 'VIRTUAL SAFETY CAR ENDING')
      ],
      window
    );

    expect(periods).toEqual([{ from: 1000, to: 1200, kind: 'vsc' }]);
  });

  it('ignores a chequered flag before lights out, and a period closed exactly at lights out', () => {
    const result = trackStatusPeriods(
      [
        trackFlag(200, 'CHEQUERED'),
        safetyCar(300, 'SAFETY CAR DEPLOYED'),
        trackFlag(1000, 'GREEN'),
        safetyCar(2000, 'SAFETY CAR DEPLOYED'),
        trackFlag(2500, 'GREEN')
      ],
      window
    );

    expect(result).toEqual({
      periods: [{ from: 2000, to: 2500, kind: 'sc' }],
      chequered: undefined
    });
  });

  it('drops a Safety Car that ends before lights out', () => {
    const { periods } = trackStatusPeriods(
      [safetyCar(200, 'SAFETY CAR DEPLOYED'), trackFlag(800, 'GREEN')],
      window
    );

    expect(periods).toEqual([]);
  });

  it('carries a VSC open at lights out that never ends to the end without a flag', () => {
    const { periods } = trackStatusPeriods([safetyCar(900, 'VSC DEPLOYED')], window);

    expect(periods).toEqual([{ from: 1000, to: 10_000, kind: 'vsc' }]);
  });

  it('drops a red flag open at lights out when a Safety Car follows it, keeping the Safety Car', () => {
    const { periods } = trackStatusPeriods(
      [trackFlag(500, 'RED'), safetyCar(1500, 'SAFETY CAR DEPLOYED'), trackFlag(2000, 'GREEN')],
      window
    );

    expect(periods).toEqual([{ from: 1500, to: 2000, kind: 'sc' }]);
  });

  it('splits a Safety Car carried over lights out where a red flag follows it', () => {
    const { periods } = trackStatusPeriods(
      [
        safetyCar(700, 'SAFETY CAR DEPLOYED'),
        trackFlag(1800, 'RED'),
        message(2600, { category: 'SessionStatus', message: 'SESSION STARTED' })
      ],
      window
    );

    expect(periods).toEqual([
      { from: 1000, to: 1800, kind: 'sc' },
      { from: 1800, to: 2600, kind: 'red' }
    ]);
  });

  it('keeps a Safety Car deployed before lights out going past a chequered flag before it', () => {
    const result = trackStatusPeriods(
      [
        safetyCar(300, 'SAFETY CAR DEPLOYED'),
        trackFlag(600, 'CHEQUERED'),
        trackFlag(1400, 'GREEN'),
        trackFlag(9000, 'CHEQUERED')
      ],
      window
    );

    expect(result).toEqual({ periods: [{ from: 1000, to: 1400, kind: 'sc' }], chequered: 9000 });
  });

  it('reads 2025 Belgium’s Safety Car start, ended by the rolling start on lap 4', () => {
    // Seconds from 13:00 UTC; lights out ("SESSION STARTED", lap 1's start) at 14:20:00.065
    const s = (seconds: number) => seconds * 1000;
    const other = (time: number, text: string) =>
      message(time, { category: 'Other', message: text });
    const spa = { lightsOut: s(4800.065), end: s(10_000) };

    const { periods } = trackStatusPeriods(
      [
        other(s(301), 'FORMATION LAP WILL BE STARTED BEHIND THE SAFETY CAR'),
        trackFlag(s(718), 'RED'),
        message(s(3290), {
          category: 'Flag',
          flag: 'CLEAR',
          scope: 'Track',
          message: 'TRACK CLEAR'
        }),
        other(s(4501), 'RACE WILL START BEHIND THE SAFETY CAR'),
        message(s(4800), {
          category: 'Flag',
          flag: 'GREEN',
          scope: 'Track',
          message: 'GREEN LIGHT - PIT EXIT OPEN'
        }),
        message(s(4800.065), { category: 'SessionStatus', message: 'SESSION STARTED' }),
        other(s(5375), 'ROLLING START')
      ],
      spa
    );

    expect(periods).toEqual([{ from: s(4800.065), to: s(5375), kind: 'sc' }]);
  });

  it('keeps a Safety Car start through an announced rolling start, until the start itself', () => {
    const other = (time: number, text: string) =>
      message(time, { category: 'Other', message: text });
    const { periods } = trackStatusPeriods(
      [
        other(500, 'RACE WILL START BEHIND THE SAFETY CAR'),
        other(600, 'RACE WILL RESUME AT 14:06 - ROLLING START PROCEDURE'),
        other(4000, 'ROLLING START')
      ],
      window
    );

    expect(periods).toEqual([{ from: 1000, to: 4000, kind: 'sc' }]);
  });

  it('ends a Safety Car start on a green flag after lights out without a rolling start message', () => {
    const { periods } = trackStatusPeriods(
      [
        message(500, { category: 'Other', message: 'RACE WILL START BEHIND THE SAFETY CAR' }),
        trackFlag(3000, 'GREEN')
      ],
      window
    );

    expect(periods).toEqual([{ from: 1000, to: 3000, kind: 'sc' }]);
  });

  describe('a wet start behind the Safety Car that ends in a standing start', () => {
    const other = (time: number, text: string) =>
      message(time, { category: 'Other', message: text });
    // No "STANDING START" message, which would end the Safety Car on its own
    const standingStart = [
      safetyCar(900, 'SAFETY CAR IN THIS LAP'),
      message(1000, { category: 'SessionStatus', message: 'SESSION STARTED' })
    ];

    it.each([
      ['deployed', safetyCar(300, 'SAFETY CAR DEPLOYED')],
      ['announced for the start', other(300, 'RACE WILL START BEHIND THE SAFETY CAR')]
    ])('shows no Safety Car when one %s is called in before lights out', (_, opening) => {
      const result = trackStatusPeriods(
        [opening, ...standingStart, trackFlag(9000, 'CHEQUERED')],
        window
      );

      expect(result).toEqual({ periods: [], chequered: 9000 });
    });

    it('reads the messages in time order', () => {
      const { periods } = trackStatusPeriods(
        [safetyCar(900, 'SAFETY CAR IN THIS LAP'), safetyCar(300, 'SAFETY CAR DEPLOYED')],
        window
      );

      expect(periods).toEqual([]);
    });

    it('carries a Safety Car deployed again after the call in, as for an aborted start', () => {
      const { periods } = trackStatusPeriods(
        [
          safetyCar(300, 'SAFETY CAR DEPLOYED'),
          safetyCar(600, 'SAFETY CAR IN THIS LAP'),
          safetyCar(800, 'SAFETY CAR DEPLOYED'),
          trackFlag(2500, 'GREEN')
        ],
        window
      );

      expect(periods).toEqual([{ from: 1000, to: 2500, kind: 'sc' }]);
    });

    it('treats a call in at lights out or after it as during the race', () => {
      const atLightsOut = trackStatusPeriods(
        [
          safetyCar(300, 'SAFETY CAR DEPLOYED'),
          safetyCar(1000, 'SAFETY CAR IN THIS LAP'),
          trackFlag(2000, 'GREEN')
        ],
        window
      );
      const inTheRace = trackStatusPeriods(
        [
          safetyCar(3000, 'SAFETY CAR DEPLOYED'),
          safetyCar(3500, 'SAFETY CAR IN THIS LAP'),
          trackFlag(4000, 'GREEN')
        ],
        window
      );

      expect(atLightsOut.periods).toEqual([{ from: 1000, to: 2000, kind: 'sc' }]);
      expect(inTheRace.periods).toEqual([{ from: 3000, to: 4000, kind: 'sc' }]);
    });

    it('leaves a VSC open at lights out, or no period at all, as it was', () => {
      const vsc = trackStatusPeriods(
        [
          safetyCar(500, 'VSC DEPLOYED'),
          safetyCar(800, 'SAFETY CAR IN THIS LAP'),
          safetyCar(1500, 'VSC ENDING')
        ],
        window
      );
      const nothingOpen = trackStatusPeriods(
        [
          safetyCar(800, 'SAFETY CAR IN THIS LAP'),
          safetyCar(2000, 'SAFETY CAR DEPLOYED'),
          trackFlag(2500, 'GREEN')
        ],
        window
      );

      expect(vsc.periods).toEqual([{ from: 1000, to: 1500, kind: 'vsc' }]);
      expect(nothingOpen.periods).toEqual([{ from: 2000, to: 2500, kind: 'sc' }]);
    });

    it('clears the call in once the start is a Safety Car start after all', () => {
      const { periods } = trackStatusPeriods(
        [
          safetyCar(300, 'SAFETY CAR DEPLOYED'),
          safetyCar(500, 'SAFETY CAR IN THIS LAP'),
          other(700, 'RACE WILL START BEHIND THE SAFETY CAR'),
          other(4000, 'ROLLING START')
        ],
        window
      );

      expect(periods).toEqual([{ from: 1000, to: 4000, kind: 'sc' }]);
    });

    it('clears the call in when a red flag before lights out opens a new period', () => {
      const { periods } = trackStatusPeriods(
        [
          safetyCar(300, 'SAFETY CAR DEPLOYED'),
          safetyCar(400, 'SAFETY CAR IN THIS LAP'),
          trackFlag(500, 'RED'),
          trackFlag(600, 'CLEAR'),
          safetyCar(800, 'SAFETY CAR DEPLOYED'),
          trackFlag(2500, 'GREEN')
        ],
        window
      );

      expect(periods).toEqual([{ from: 1000, to: 2500, kind: 'sc' }]);
    });

    it('ends the called-in Safety Car at lights out whatever closes it, and keeps later periods', () => {
      const byGreen = trackStatusPeriods(
        [safetyCar(300, 'SAFETY CAR DEPLOYED'), ...standingStart, trackFlag(2000, 'GREEN')],
        window
      );
      const byVsc = trackStatusPeriods(
        [
          safetyCar(300, 'SAFETY CAR DEPLOYED'),
          ...standingStart,
          safetyCar(3000, 'VSC DEPLOYED'),
          safetyCar(3500, 'VSC ENDING'),
          safetyCar(5000, 'SAFETY CAR DEPLOYED'),
          safetyCar(5800, 'SAFETY CAR IN THIS LAP'),
          trackFlag(6000, 'CLEAR')
        ],
        window
      );
      const twice = trackStatusPeriods(
        [
          safetyCar(300, 'SAFETY CAR DEPLOYED'),
          safetyCar(600, 'SAFETY CAR IN THIS LAP'),
          ...standingStart,
          trackFlag(1500, 'RED'),
          message(2500, { category: 'SessionStatus', message: 'SESSION STARTED' })
        ],
        window
      );

      expect(byGreen.periods).toEqual([]);
      expect(byVsc.periods).toEqual([
        { from: 3000, to: 3500, kind: 'vsc' },
        { from: 5000, to: 6000, kind: 'sc' }
      ]);
      expect(twice.periods).toEqual([{ from: 1500, to: 2500, kind: 'red' }]);
    });

    it('leaves a red flag open at lights out as it was', () => {
      const { periods } = trackStatusPeriods(
        [
          trackFlag(300, 'RED'),
          safetyCar(800, 'SAFETY CAR IN THIS LAP'),
          message(2000, { category: 'SessionStatus', message: 'SESSION STARTED' }),
          safetyCar(3000, 'SAFETY CAR DEPLOYED'),
          trackFlag(4000, 'GREEN')
        ],
        window
      );

      expect(periods).toEqual([{ from: 3000, to: 4000, kind: 'sc' }]);
    });
  });

  it('closes a period still open at the chequered flag, or at the end without one', () => {
    const withFlag = trackStatusPeriods(
      [safetyCar(8000, 'SAFETY CAR DEPLOYED'), trackFlag(9000, 'CHEQUERED')],
      window
    );
    const withoutFlag = trackStatusPeriods([safetyCar(8000, 'SAFETY CAR DEPLOYED')], window);

    expect(withFlag.periods).toEqual([{ from: 8000, to: 9000, kind: 'sc' }]);
    expect(withoutFlag).toEqual({
      periods: [{ from: 8000, to: 10_000, kind: 'sc' }],
      chequered: undefined
    });
  });
});
