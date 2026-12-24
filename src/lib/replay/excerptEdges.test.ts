// @vitest-environment node
import { buildOutline, TrackShape } from '~/lib/track';
import { decodeTimeline } from './decode';
import { openingLapExcerpt } from './excerpt';
import { pointAt } from './interpolate';
import { towerAt } from './tower';
import { ReplayTimeline } from './types';
import abuDhabiLap from '~/test/fixtures/abu-dhabi-lap.json';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';
import { circle, drive } from '~/test/tracks';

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
    const excerpt = openingLapExcerpt({ ...sampleTimeline, pits: [[4, 150, 100, null]] });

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

/* Every car's tower status in the excerpt at each half second, and in the full replay */
const statusesMatch = (full: ReplayTimeline) => {
  const excerpt = openingLapExcerpt(full);
  const from = full.lightsOut - excerpt.lightsOut;
  const decodedFull = decodeTimeline(full);
  const decodedExcerpt = decodeTimeline(excerpt);
  const statuses = (decoded: typeof decodedFull, time: number) =>
    Object.fromEntries(towerAt(decoded, time).rows.map(row => [row.driver, row.status]));
  for (let time = 0; time <= excerpt.duration; time += 0.5) {
    expect(statuses(decodedExcerpt, time), `at ${time} s`).toEqual(
      statuses(decodedFull, time + from)
    );
  }
  return excerpt;
};

/* `seconds` steps of `speed` m/s after a 0 start, delta-encoded */
const series = ({ speed, seconds }: { speed: number; seconds: number }) => [
  0,
  ...Array.from({ length: seconds }, () => speed)
];

describe('openingLapExcerpt classification edges', () => {
  // The sample's window runs from 7 s to 42 s (lap 2 from 40 s, plus 2 s)
  it('drops a car whose series runs to the window’s last second, keeps one a second short', () => {
    const excerpt = statusesMatch({
      ...sampleTimeline,
      progress: {
        ...sampleTimeline.progress,
        2: series({ speed: 45, seconds: 42 }),
        4: series({ speed: 30, seconds: 41 })
      }
    });

    expect(excerpt.duration).toBe(35);
    expect(excerpt.classification.map(result => result.driver)).toEqual([4]);
  });

  it('keeps the rows of cars that never reach the window, or have no series', () => {
    const progress: ReplayTimeline['progress'] = {
      ...sampleTimeline.progress,
      2: series({ speed: 45, seconds: 3 })
    };
    delete progress[4];
    const excerpt = statusesMatch({ ...sampleTimeline, progress });

    expect(excerpt.classification).toEqual([
      { driver: 2, position: null, status: 'dnf' },
      { driver: 4, position: null, status: 'dsq' }
    ]);
  });

  it('matches the full tower when no car has a lap 2 start and a car retires inside the window', () => {
    const excerpt = statusesMatch({
      ...sampleTimeline,
      laps: { 1: [100], 2: [100], 3: [100], 4: [100] },
      // The flag after the end: the excerpt never shows the classification by design
      chequered: 1100
    });

    // To the replay's end: car 2 retires at 50 s, car 3's series stops a second short
    expect(excerpt.duration).toBe(93);
    expect(excerpt.classification.map(result => result.driver)).toEqual([3, 2]);
  });

  it('keeps no rows when every car runs through the window', () => {
    expect(openingLapExcerpt(sampleTimeline).classification).toEqual([]);
  });
});

/* The largest distance (viewBox units) between a car on the full outline and on the excerpt's */
const worstError = (full: TrackShape) => {
  const thin = openingLapExcerpt({ ...sampleTimeline, track: full }).track;
  let worst = 0;
  for (let distance = 0; distance <= full.length * 2; distance += 0.25) {
    const a = pointAt(full, distance);
    const b = pointAt(thin, distance);
    worst = Math.max(worst, Math.hypot(a.x - b.x, a.y - b.y));
  }
  return worst;
};

describe('openingLapExcerpt outline', () => {
  const { lap, samples } = abuDhabiLap;
  const abuDhabi = buildOutline(
    samples.map(([offset, x, y]) => ({ time: lap.startTime + offset, x, y })),
    lap
  );

  it('keeps every fourth point of a real outline from the timing line, in whole units', () => {
    const { frame: _frame, ...full } = abuDhabi;
    const thin = openingLapExcerpt({ ...sampleTimeline, track: full }).track;
    const pairs = full.points.length / 2;

    expect(thin.step).toBe(20);
    expect(thin.points).toHaveLength(Math.ceil(pairs / 4) * 2);
    thin.points.forEach((value, index) => {
      const source = full.points[Math.floor(index / 2) * 8 + (index % 2)];
      expect(value).toBe(Math.round(source));
    });
    expect({ ...thin, points: [], step: 0 }).toEqual({ ...full, points: [], step: 0 });
  });

  it('places a car on a real circuit within 2 units of the full outline, laps over', () => {
    const { frame: _frame, ...full } = abuDhabi;
    expect(worstError(full)).toBeLessThan(2);
  });

  // Point counts that leave 0 to 3 points after the last kept one: the closing segment differs
  it.each([1000, 1005, 1010, 1015])(
    'closes a %i m lap without a jump at the timing line',
    length => {
      const ring = circle(length);
      const { frame: _frame, ...full } = buildOutline(
        drive(ring, { from: -100, to: length + 100, speed: 50, startTime: -2000 }),
        { startTime: 0, duration: length / 50 }
      );
      const thin = openingLapExcerpt({ ...sampleTimeline, track: full }).track;
      const before = pointAt(thin, thin.length - 0.01);
      const after = pointAt(thin, thin.length);

      expect(full.points.length / 2 - 4 * (thin.points.length / 2 - 1)).toBeGreaterThan(0);
      expect(Math.hypot(before.x - after.x, before.y - after.y)).toBeLessThan(0.5);
      expect(worstError(full)).toBeLessThan(2);
    }
  );
});
