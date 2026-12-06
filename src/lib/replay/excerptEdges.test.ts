// @vitest-environment node
import { decodeTimeline } from './decode';
import { openingLapExcerpt } from './excerpt';
import { towerAt } from './tower';
import { ReplayTimeline } from './types';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const statusAt = (timeline: ReplayTimeline, { driver, time }: { driver: number; time: number }) =>
  towerAt(decodeTimeline(timeline), time).rows.find(row => row.driver === driver)!.status;

describe('openingLapExcerpt edge cases', () => {
  // The window starts 7 s in: a car whose series ends before that never leaves the grid
  it('has a car that stopped before the window out from the start', () => {
    const excerpt = openingLapExcerpt({
      ...sampleTimeline,
      progress: { ...sampleTimeline.progress, 2: [0, 0, 0] }
    });

    expect(excerpt.progress[2]).toEqual([]);
    expect(statusAt(excerpt, { driver: 2, time: 0 })).toBe('out');
    expect(statusAt(excerpt, { driver: 2, time: excerpt.duration })).toBe('out');
  });

  it('has a car with no progress at all out, with the others running', () => {
    const progress = { ...sampleTimeline.progress };
    delete progress[2];
    const excerpt = openingLapExcerpt({ ...sampleTimeline, progress });

    expect(statusAt(excerpt, { driver: 2, time: 5 })).toBe('out');
    expect(statusAt(excerpt, { driver: 1, time: 5 })).toBe('running');
  });

  it('keeps a pit-lane starter in the pit lane until it leaves it', () => {
    // In the lane from 5 s to 15 s of the full replay: 8 s of the excerpt
    const excerpt = openingLapExcerpt({ ...sampleTimeline, pits: [[4, 150, 100]] });

    expect(statusAt(excerpt, { driver: 4, time: 0 })).toBe('pit');
    expect(statusAt(excerpt, { driver: 4, time: 7 })).toBe('pit');
    expect(statusAt(excerpt, { driver: 4, time: 9 })).toBe('running');
  });

  it('tints a lap under a red flag to its very end, within the cap', () => {
    const excerpt = openingLapExcerpt({
      ...sampleTimeline,
      duration: 400,
      progress: { 1: [0, ...Array.from({ length: 400 }, () => 1)] },
      laps: { 1: [100, 3000] },
      trackStatus: [[150, 2800, 'red']],
      chequered: 3900
    });

    const decoded = decodeTimeline(excerpt);
    expect(excerpt.duration).toBe(153);
    expect(towerAt(decoded, excerpt.duration - 1).trackStatus).toBe('red');
  });

  it('never runs past the end of a replay cut short', () => {
    const excerpt = openingLapExcerpt({
      ...sampleTimeline,
      duration: 30,
      laps: { 1: [100] },
      chequered: 250
    });

    expect(excerpt.duration).toBe(23);
    // After the excerpt's end all the same, so the tower never turns into the classification
    expect(excerpt.chequered).toBeGreaterThan(excerpt.duration * 10);
  });
});
