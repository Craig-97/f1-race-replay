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
