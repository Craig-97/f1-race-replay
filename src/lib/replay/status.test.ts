// @vitest-environment node
import { decodeTimeline } from './decode';
import { isGreenFlash, lapAt, trackStatusAt } from './status';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

describe('lapAt', () => {
  it('shows lap 1 on the grid and from lights out', () => {
    expect(lapAt(timeline, 0)).toBe(1);
    expect(lapAt(timeline, 10)).toBe(1);
  });

  it("follows the leader's lap starts, exactly at the start time", () => {
    expect(lapAt(timeline, 39.9)).toBe(1);
    expect(lapAt(timeline, 40)).toBe(2);
    expect(lapAt(timeline, 70)).toBe(3);
  });

  it("stops at the race's lap count", () => {
    const extraLap = decodeTimeline({
      ...sampleTimeline,
      laps: { ...sampleTimeline.laps, 1: [100, 400, 700, 850] }
    });

    expect(lapAt(extraLap, 100)).toBe(3);
  });
});

describe('trackStatusAt', () => {
  it('is green outside any period', () => {
    expect(trackStatusAt(timeline, 0)).toBe('green');
    expect(trackStatusAt(timeline, 19.9)).toBe('green');
  });

  it('shows a period from its start up to its end', () => {
    expect(trackStatusAt(timeline, 20)).toBe('sc');
    expect(trackStatusAt(timeline, 29.9)).toBe('sc');
    expect(trackStatusAt(timeline, 30)).toBe('green');
  });

  it('shows the chequered flag from when it falls to the end', () => {
    expect(trackStatusAt(timeline, 79.9)).toBe('green');
    expect(trackStatusAt(timeline, 80)).toBe('chequered');
    expect(trackStatusAt(timeline, 100)).toBe('chequered');
  });
});

describe('isGreenFlash', () => {
  it('flashes going back to green from SC, VSC or red only', () => {
    expect(isGreenFlash({ from: 'sc', to: 'green' })).toBe(true);
    expect(isGreenFlash({ from: 'vsc', to: 'green' })).toBe(true);
    expect(isGreenFlash({ from: 'red', to: 'green' })).toBe(true);
    expect(isGreenFlash({ from: 'green', to: 'sc' })).toBe(false);
    expect(isGreenFlash({ from: 'sc', to: 'chequered' })).toBe(false);
    expect(isGreenFlash({ from: 'green', to: 'green' })).toBe(false);
  });
});
