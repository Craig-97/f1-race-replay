// @vitest-environment node
import { decodeTimeline } from './decode';
import { towerAt } from './tower';
import { ReplayTimeline } from './types';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const timeline = decodeTimeline(sampleTimeline);

const order = (time: number) => towerAt(timeline, time).rows.map(row => row.driver);
const row = (time: number, driver: number) =>
  towerAt(timeline, time).rows.find(r => r.driver === driver)!;

describe('towerAt', () => {
  it('starts in grid order, 10 s before lights out, on lap 1', () => {
    const view = towerAt(timeline, 0);

    expect(view.rows.map(r => [r.driver, r.position])).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4]
    ]);
    expect(view).toMatchObject({ lap: 1, trackStatus: 'green', clock: -10 });
    expect(view.rows.every(r => r.status === 'running')).toBe(true);
  });

  it('counts the race clock in whole seconds since lights out', () => {
    expect(towerAt(timeline, 9.5).clock).toBe(-1);
    expect(towerAt(timeline, 10).clock).toBe(0);
    expect(towerAt(timeline, 71.9).clock).toBe(61);
  });

  it('applies a position change from its exact time', () => {
    expect(order(30.5)).toEqual([1, 3, 2, 4]);
  });

  it('keeps the order from before a swap while only the car moving up has reported', () => {
    // Car 3 reports P2 at 30 s; car 2 still reports P2 until 30.5 s
    expect(order(30)).toEqual([1, 2, 3, 4]);
    expect(order(30.4)).toEqual([1, 2, 3, 4]);
  });

  it('keeps the order from before a swap while only the car moving down has reported', () => {
    // Mirrored: car 2 reports P3 at 30 s; car 3 still reports P3 until 30.5 s
    const downFirst = decodeTimeline({
      ...sampleTimeline,
      positions: [...sampleTimeline.positions.slice(0, 4), [300, 2, 3], [305, 3, 2]]
    });
    const orderAt = (time: number) => towerAt(downFirst, time).rows.map(r => r.driver);

    expect(orderAt(30)).toEqual([1, 2, 3, 4]);
    expect(orderAt(30.2)).toEqual([1, 2, 3, 4]);
    expect(orderAt(30.5)).toEqual([1, 3, 2, 4]);
  });

  it('shows the leader at no gap and the others by gap and OpenF1’s interval', () => {
    // The gap grid's second value, from 4 s
    expect(row(4, 1)).toMatchObject({ gap: { seconds: 0 }, interval: null });
    expect(row(4, 2)).toMatchObject({ gap: { seconds: 1.2 }, interval: { seconds: 1.2 } });
    expect(row(4, 3)).toMatchObject({ gap: { seconds: 2 }, interval: { seconds: 0.8 } });
    expect(row(7.9, 2).gap).toEqual({ seconds: 1.2 });
    expect(row(8, 2).gap).toEqual({ seconds: 1.5 });
  });

  it('takes the interval from OpenF1, not from the two cars’ gaps to the leader', () => {
    // From 32 s car 2 (gap 1.5 s) runs behind car 3 (gap 2.0 s): the gaps would say +0.0
    expect(order(32)).toEqual([1, 3, 2, 4]);
    expect(row(32, 2).interval).toEqual({ seconds: 0.5 });
  });

  it('works the interval out from the gaps where OpenF1 has none, if they agree on the order', () => {
    const noIntervals = decodeTimeline({
      ...sampleTimeline,
      gaps: {
        ...sampleTimeline.gaps,
        intervals: { 1: [], 2: [], 3: [], 4: [] }
      }
    });
    const rowAt = (time: number, driver: number) =>
      towerAt(noIntervals, time).rows.find(r => r.driver === driver)!;

    expect(rowAt(4, 3).interval).toEqual({ seconds: 0.8 });
    // Car 2's gap (1.5 s) is smaller than car 3's (2.0 s) ahead of it: unknown, never +0.0
    expect(rowAt(32, 2).interval).toBeNull();
    // Behind a lapped car
    expect(rowAt(44, 2).interval).toBeNull();
  });

  it('has no gap before the first one arrives', () => {
    expect(row(0, 2)).toMatchObject({ gap: null, interval: null });
  });

  it('shows laps down as laps for both gap and interval', () => {
    expect(row(40, 3)).toMatchObject({ gap: { laps: 1 }, interval: { laps: 1 } });
  });

  it('has no interval behind a lapped car when OpenF1 gives none', () => {
    // Car 4 (35 tenths) runs behind car 3 (a lap down) after car 2 retires
    expect(order(52)).toEqual([1, 3, 4, 2]);
    expect(row(52, 4)).toMatchObject({ gap: { seconds: 3.5 }, interval: null });
  });

  it('shows PIT for the lane time before the pit exit, and not after it', () => {
    expect(row(44.9, 3).status).toBe('running');
    expect(row(45, 3).status).toBe('pit');
    expect(row(55, 3).status).toBe('pit');
    expect(row(55.1, 3).status).toBe('running');
  });

  it('takes the tyre from the stint covering the car’s current lap', () => {
    expect(row(0, 3).compound).toBe('soft');
    expect(row(44.9, 3).compound).toBe('soft');
    expect(row(45, 3).compound).toBe('hard');
    expect(row(50, 1).compound).toBe('medium');
    expect(row(50, 2).compound).toBe('unknown');
  });

  it('drops a car to the bottom as OUT, with no gap, once its series ends', () => {
    expect(row(50, 2).status).toBe('running');
    expect(row(50.1, 2)).toMatchObject({
      status: 'out',
      position: 4,
      gap: null,
      interval: null
    });
  });

  it('switches to the official classification at the chequered flag', () => {
    expect(order(79.9)).toEqual([1, 3, 4, 2]);
    const view = towerAt(timeline, 80);

    expect(view.rows.map(r => [r.driver, r.status])).toEqual([
      [1, 'running'],
      [3, 'running'],
      [2, 'out'],
      [4, 'dsq']
    ]);
    expect(view).toMatchObject({ lap: 3, trackStatus: 'chequered' });
  });

  it('keeps a finisher whose series stops short of the end in the race', () => {
    expect(row(100, 3).status).toBe('running');
    expect(order(100)).toEqual([1, 3, 2, 4]);
  });

  describe('pit windows', () => {
    const withPits = (pits: ReplayTimeline['pits']) => decodeTimeline({ ...sampleTimeline, pits });
    const statusIn = (decoded: typeof timeline, time: number) =>
      towerAt(decoded, time).rows.find(r => r.driver === 3)!.status;

    it('shows PIT once per stop for a car with two stops, and running between', () => {
      const decoded = withPits([
        [3, 300, 50, null],
        [3, 600, 200, null]
      ]);
      expect(statusIn(decoded, 24.9)).toBe('running');
      expect(statusIn(decoded, 25)).toBe('pit');
      expect(statusIn(decoded, 30)).toBe('pit');
      expect(statusIn(decoded, 30.1)).toBe('running');
      expect(statusIn(decoded, 39.9)).toBe('running');
      expect(statusIn(decoded, 40)).toBe('pit');
      expect(statusIn(decoded, 60)).toBe('pit');
      expect(statusIn(decoded, 60.1)).toBe('running');
    });

    it('handles a pit-lane start: in the lane from before the replay opens until the exit', () => {
      // Leaves the lane at 15 s after 25 s in it, so it entered at -10 s
      const decoded = withPits([[3, 150, 250, null]]);
      expect(statusIn(decoded, 0)).toBe('pit');
      expect(statusIn(decoded, 15)).toBe('pit');
      expect(statusIn(decoded, 15.1)).toBe('running');
    });

    it('never shows PIT once the chequered flag has fallen', () => {
      const decoded = withPits([[3, Math.round(timeline.chequered * 10) + 50, 300, null]]);
      expect(statusIn(decoded, decoded.chequered)).toBe('running');
    });
  });
});

describe('towerAt: sectors shown and the weather reading', () => {
  const view = (time: number) => {
    const { sectorsShown, weather } = towerAt(timeline, time);
    return { sectorsShown, weather };
  };

  it('counts the sector ends at or before the moment', () => {
    expect(view(0).sectorsShown).toBe(0);
    expect(view(19.9).sectorsShown).toBe(0);
    // Car 1's S1 ends at 20 s exactly
    expect(view(20).sectorsShown).toBe(1);
    expect(view(45).sectorsShown).toBe(9);
    // Both events at 70 s count together
    expect(view(70).sectorsShown).toBe(17);
    expect(view(100).sectorsShown).toBe(timeline.sectorEvents.length);
  });

  it('picks the latest weather reading, or -1 without one', () => {
    expect(view(0).weather).toBe(0);
    expect(view(59.9).weather).toBe(0);
    expect(view(60).weather).toBe(1);
    expect(towerAt({ ...timeline, weather: [] }, 50).weather).toBe(-1);
  });
});
