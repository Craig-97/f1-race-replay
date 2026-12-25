import { decodeTimeline } from './decode';
import { keyMoments } from './moments';
import { dragTo, scrubDetailsAt, scrubRate } from './scrub';
import { RACE_SESSION } from './session';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

describe('scrubRate', () => {
  it.each([
    [0, 1],
    [40, 1],
    [41, 1 / 2],
    [80, 1 / 2],
    [81, 1 / 4],
    [121, 1 / 8],
    [600, 1 / 8]
  ])('%d px from the bar it is %d', (distance, rate) => {
    expect(scrubRate(distance)).toBe(rate);
  });
});

describe('dragTo', () => {
  it('keeps up with the pointer, or covers a share of the way, within the bar', () => {
    const start = { pointer: 100, position: 100 };
    expect(dragTo(start, { pointer: 150, rate: 1, width: 400 }).position).toBe(150);
    expect(dragTo(start, { pointer: 150, rate: 1 / 4, width: 400 }).position).toBe(112.5);
    expect(dragTo(start, { pointer: 900, rate: 1, width: 400 }).position).toBe(400);
    expect(dragTo(start, { pointer: -50, rate: 1, width: 400 }).position).toBe(0);
  });
});

describe('scrubDetailsAt', () => {
  const timeline = decodeTimeline({ ...sampleTimeline, overtakes: [] });
  // The Safety Car at 20 s and car 3's stop with car 2's retirement from 45 s
  const moments = keyMoments(timeline);
  const details = (time: number, options: { reached: number; pinned?: number }) =>
    scrubDetailsAt(timeline, {
      session: RACE_SESSION,
      moments,
      near: 2,
      pinned: null,
      time,
      ...options
    });

  it('says only the lap and time past the furthest moment reached', () => {
    expect(details(45, { reached: 44, pinned: 3 })).toEqual({
      at: 'Lap 2 of 3, 0:00:35',
      places: [],
      moment: null
    });
  });

  it('adds the leader, the pinned driver and the key moment where the replay has been', () => {
    expect(details(45, { reached: 100, pinned: 3 })).toEqual({
      at: 'Lap 2 of 3, 0:00:35',
      places: ['D1 leads', 'D3 P2'],
      moment: moments.find(({ time }) => time === 45)!.text
    });
    expect(details(35, { reached: 100 }).moment).toBeNull();
  });

  it('names the leader once when pinned, and says who is out', () => {
    expect(details(60, { reached: 100, pinned: 1 }).places).toEqual(['D1 leads']);
    expect(details(60, { reached: 100, pinned: 2 }).places).toEqual(['D1 leads', 'D2 out']);
  });

  it('keeps back a moment whose text runs past what was reached', () => {
    expect(details(20, { reached: 27 }).moment).toBeNull();
    expect(details(20, { reached: 28 }).moment).toBe('Safety Car');
  });

  it('has nobody leading before lights out', () => {
    expect(details(5, { reached: 100 }).places).toEqual([]);
  });
});
