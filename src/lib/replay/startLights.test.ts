// @vitest-environment node
import { revLevelAt, startCues, startLightsAt, startLightsTiming } from './startLights';

const timing = startLightsTiming({ sessionKey: 9839, lightsOut: 10 });

describe('startLightsTiming', () => {
  it('works the hold out from the session key', () => {
    expect(timing).toEqual({ hold: 3, firstLight: 3, lightsOut: 10, enter: 2.4, leave: 11 });
  });

  it('keeps the hold between 0.2 and 3.0 s', () => {
    const short = startLightsTiming({ sessionKey: 15, lightsOut: 10 });
    expect(short.hold).toBeCloseTo(0.2);
    expect(short.firstLight).toBeCloseTo(5.8);

    const long = startLightsTiming({ sessionKey: 14, lightsOut: 10 });
    expect(long.hold).toBeCloseTo(3);
  });

  it('reads lightsOut rather than assuming 10', () => {
    const late = startLightsTiming({ sessionKey: 9839, lightsOut: 20 });
    expect(late.firstLight).toBe(13);
    expect(late.leave).toBe(21);
  });
});

describe('startLightsAt', () => {
  it('shows nothing before the gantry enters', () => {
    expect(startLightsAt(timing, 0)).toEqual({ shown: false, lit: 0, out: false });
    expect(startLightsAt(timing, 2.39)).toEqual({ shown: false, lit: 0, out: false });
  });

  it('shows the dark gantry from the entrance to the first light', () => {
    expect(startLightsAt(timing, 2.4)).toEqual({ shown: true, lit: 0, out: false });
    expect(startLightsAt(timing, 2.99)).toEqual({ shown: true, lit: 0, out: false });
  });

  it('lights one column a second', () => {
    expect([3, 4, 5, 6, 7].map(time => startLightsAt(timing, time).lit)).toEqual([1, 2, 3, 4, 5]);
    expect(startLightsAt(timing, 3.99).lit).toBe(1);
    expect(startLightsAt(timing, 5.5).lit).toBe(3);
  });

  it('holds all five until lights out', () => {
    expect(startLightsAt(timing, 9.99)).toEqual({ shown: true, lit: 5, out: false });
  });

  it('goes dark at lights out and leaves one second later', () => {
    expect(startLightsAt(timing, 10)).toEqual({ shown: true, lit: 0, out: true });
    expect(startLightsAt(timing, 10.99)).toEqual({ shown: true, lit: 0, out: true });
    expect(startLightsAt(timing, 11)).toEqual({ shown: false, lit: 0, out: false });
    expect(startLightsAt(timing, 300)).toEqual({ shown: false, lit: 0, out: false });
  });

  it('copes with a hold at both ends', () => {
    const short = startLightsTiming({ sessionKey: 15, lightsOut: 10 });
    expect(startLightsAt(short, short.firstLight).lit).toBe(1);
    expect(startLightsAt(short, short.firstLight + 4).lit).toBe(5);
    expect(startLightsAt(short, short.firstLight + 3.99).lit).toBe(4);

    const long = startLightsTiming({ sessionKey: 14, lightsOut: 10 });
    expect(startLightsAt(long, 7).lit).toBe(5);
    expect(startLightsAt(long, 9.99).lit).toBe(5);
  });

  it('opens part-way in when the entrance would be before t = 0', () => {
    const tight = startLightsTiming({ sessionKey: 14, lightsOut: 5 });
    expect(tight.enter).toBeCloseTo(-2.6);
    expect(startLightsAt(tight, 0)).toEqual({ shown: true, lit: 3, out: false });
  });
});

describe('revLevelAt', () => {
  it('is silent outside the build-up', () => {
    expect(revLevelAt(timing, 0)).toBe(0);
    expect(revLevelAt(timing, 2.39)).toBe(0);
    expect(revLevelAt(timing, 10)).toBe(0);
    expect(revLevelAt(timing, 20)).toBe(0);
  });

  it('builds from 0 towards 1 with an ease-in curve', () => {
    const mid = revLevelAt(timing, 2.4 + 3.8);
    expect(revLevelAt(timing, 2.4)).toBe(0);
    expect(mid).toBeCloseTo(0.25);
    expect(revLevelAt(timing, 9.99)).toBeGreaterThan(0.99);
    expect(revLevelAt(timing, 9.99)).toBeLessThanOrEqual(1);
  });
});

describe('startCues', () => {
  it('beeps for the light crossed', () => {
    expect(startCues(timing, { from: 2.9, to: 3.1 })).toEqual(['beep']);
    expect(startCues(timing, { from: 3, to: 3.2 })).toEqual([]);
    expect(startCues(timing, { from: 2.9, to: 3 })).toEqual(['beep']);
  });

  it('launches at lights out', () => {
    expect(startCues(timing, { from: 9.9, to: 10 })).toEqual(['launch']);
    expect(startCues(timing, { from: 10, to: 10.2 })).toEqual([]);
  });

  it('plays nothing between lights', () => {
    expect(startCues(timing, { from: 3.1, to: 3.5 })).toEqual([]);
    expect(startCues(timing, { from: 0, to: 0.25 })).toEqual([]);
  });

  it('plays every cue in a step of up to a second', () => {
    expect(startCues(timing, { from: 2.5, to: 3.5 })).toEqual(['beep']);
    const quick = startLightsTiming({ sessionKey: 0, lightsOut: 10 });
    expect(quick.firstLight).toBeCloseTo(5.8);
    expect(startCues(quick, { from: 8.9, to: 9.9 })).toEqual(['beep']);
  });

  it('plays nothing after a seek', () => {
    expect(startCues(timing, { from: 0, to: 5.5 })).toEqual([]);
    expect(startCues(timing, { from: 2, to: 3.1 })).toEqual([]);
    expect(startCues(timing, { from: 8, to: 10 })).toEqual([]);
    expect(startCues(timing, { from: 10, to: 4 })).toEqual([]);
    expect(startCues(timing, { from: 4, to: 4 })).toEqual([]);
  });
});
