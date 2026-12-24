import { decodeTimeline, driverLapsAt } from '~/lib/replay';
import { QualifyingRow } from '~/lib/season';
import { partAt, qualifyingOf, timeLeft } from './clock';
import { qualifyingFeed, qualifyingMoments } from './feed';
import { withLapTags } from './lapTags';
import { goThrough, qualifyingTowerAt } from './tower';
import { recordedQualifying, recordedRows, RecordedSession } from '~/test/qualifying';

/* The whole session, second by second, from recorded race control, laps and results */
const load = (name: RecordedSession) => {
  const timeline = decodeTimeline(recordedQualifying(name));
  return { timeline, qualifying: qualifyingOf(timeline) };
};

const NAMES: RecordedSession[] = ['saoPaulo2024', 'monaco2024', 'british2026'];

describe.each(NAMES)('%s', name => {
  const { timeline, qualifying } = load(name);
  const { parts, results } = qualifying;
  const seconds = Array.from({ length: timeline.duration + 1 }, (_, second) => second);

  it('ends each part in the official order, with the official times', () => {
    parts.forEach(({ settled }, part) => {
      const { rows } = qualifyingTowerAt(timeline, Math.ceil(settled / 10));
      const official = results.map(row => ({ driver: row[0], time: row[part + 1], last: row[4] }));
      const inPart = new Set(official.filter(({ last }) => last >= part).map(row => row.driver));
      const own = rows.filter(({ driver }) => inPart.has(driver));
      expect(own.map(({ best }) => best)).toEqual(
        own.map(({ driver }) => official.find(row => row.driver === driver)!.time)
      );
      const times = own.map(({ best }) => best ?? Infinity);
      if (part < 2) expect(times).toEqual(times.toSorted((a, b) => a - b));
      else expect(rows.map(({ driver }) => driver)).toEqual(results.map(([driver]) => driver));
    });
  });

  it('has nearly every official time from the laps themselves, before the part is settled', () => {
    const missed = parts.flatMap(({ settled }, part) => {
      const before = qualifyingTowerAt(timeline, (settled - 1) / 10);
      const own = new Map(before.rows.map(({ driver, best }) => [driver, best]));
      return results
        .filter(row => row[4] >= part && row[part + 1] !== null)
        .filter(row => own.get(row[0]) !== row[part + 1])
        .map(([driver]) => `Q${part + 1} ${driver}`);
    });
    // The last lap of a part may land in its last tenth
    expect(missed.length).toBeLessThanOrEqual(4);
  });

  it('never goes back a part, nor loses a driver, and the clock only counts down', () => {
    const states = seconds.map(second => qualifyingTowerAt(timeline, second));
    states.forEach((state, second) => {
      const before = states[second - 1];
      expect(new Set(state.rows.map(({ driver }) => driver)).size).toBe(results.length);
      if (!before) return;
      expect(state.part).toBeGreaterThanOrEqual(before.part!);
      if (state.part === before.part) expect(state.left).toBeLessThanOrEqual(before.left!);
    });
  });

  it('knocks out those who go no further, and keeps them below the rest', () => {
    const cars = results.length;
    expect([0, 1, 2].map(part => goThrough(qualifying, part))).toEqual([
      cars === 22 ? 16 : 15,
      10,
      0
    ]);
    const { rows } = qualifyingTowerAt(timeline, parts[2].start / 10);
    expect(rows.map(({ eliminated }) => eliminated)).toEqual(rows.map((_, index) => index >= 10));
  });

  it('has the moments in order, starting with Q1, inside the replay', () => {
    const moments = qualifyingMoments(timeline);
    const times = moments.map(({ time }) => time);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
    expect(moments[0].text).toContain('Q1');
    expect(times.every(time => time >= 0 && time <= timeline.duration)).toBe(true);
  });
});

describe('the clock', () => {
  const { qualifying } = load('saoPaulo2024');
  const [, q2, q3] = qualifying.parts;

  it('starts full and stands still under a red flag', () => {
    expect(timeLeft(q2, q2.start / 10)).toBe(15 * 60);
    const [from, to] = q2.stops[0];
    expect(timeLeft(q2, from / 10 + 1)).toBe(timeLeft(q2, to / 10));
    expect(timeLeft(q2, to / 10 + 10)).toBeLessThan(timeLeft(q2, to / 10));
  });

  it('keeps what was left when a part is called off, and is at zero at a chequered flag', () => {
    expect(timeLeft(q2, q2.end / 10)).toBeGreaterThan(40);
    expect(timeLeft(q3, q3.end / 10)).toBe(0);
  });

  it('moves straight on to the next part, with no break between', () => {
    expect(partAt(qualifying, (q2.end - 1) / 10)).toBe(1);
    expect(partAt(qualifying, q2.end / 10)).toBe(2);
    expect(q3.start - q2.end).toBeLessThanOrEqual(60);
  });
});

describe('what race control does to a lap', () => {
  it('shows a time until it is deleted, then the one before it', () => {
    const { timeline, qualifying } = load('monaco2024');
    // Sainz, Q3: 1:21.953 deleted at 14:51:01
    const [at, driver] = qualifying.times.find(
      ([time, own, best]) => own === 55 && best === 81_953 && time > qualifying.parts[2].start
    )!;
    const bestAt = (time: number) =>
      qualifyingTowerAt(timeline, time).rows.find(row => row.driver === driver)!.best;
    expect(bestAt(at / 10)).toBe(81_953);
    const [deletedAt] = qualifying.deleted.find(([time, own]) => own === 55 && time > at)!;
    expect(bestAt(deletedAt / 10 + 0.1)).not.toBe(81_953);
  });

  it('marks out laps, and a deleted lap from when it was deleted', () => {
    const { timeline, qualifying } = load('monaco2024');
    const [deletedAt, driver, lap] = qualifying.deleted.find(([, own]) => own === 44)!;
    const tagsAt = (time: number) => {
      const laps = driverLapsAt(timeline, {
        driver,
        shown: qualifyingTowerAt(timeline, time).sectorsShown,
        status: 'running',
        started: true
      });
      const rows = withLapTags(laps, { timeline, driver, time });
      return new Map(
        [...rows.laps, ...(rows.live ? [rows.live] : [])].map(row => [row.lap, row.tag])
      );
    };
    expect(tagsAt(deletedAt / 10 - 1).get(lap)).toBeUndefined();
    expect(tagsAt(deletedAt / 10 + 1).get(lap)).toBe('deleted');
    expect(tagsAt(deletedAt / 10 + 1).get(1)).toBe('out');
  });

  it('gives a reinstated lap back when race control does', () => {
    const { qualifying } = load('british2026');
    // Deleted and given back between Q1 and Q2, so it never stops counting in the replay
    const [at, , , until] = qualifying.deleted.find(([, driver]) => driver === 11)!;
    expect(until).toBe(at);
    expect(qualifying.times.some(([, driver, best]) => driver === 11 && best === 91_451)).toBe(
      true
    );
  });
});

describe('drivers without the usual data', () => {
  it('works out a time OpenF1 leaves out of a disqualified driver’s from their laps', () => {
    const rows = recordedQualifying('monaco2024').qualifying!.results;
    const own = rows.find(([driver]) => driver === 27)!;
    const results = recordedRows('monaco2024').map((row): QualifyingRow =>
      row.driverNumber === 27 ? { ...row, times: [null, row.times[1], null] } : row
    );
    const without = recordedQualifying('monaco2024', { results }).qualifying!;
    expect(without.results.find(([driver]) => driver === 27)).toEqual(own);
  });

  it('keeps a car that broke down out in the next part, and one that took no part in its garage', () => {
    const { timeline, qualifying } = load('british2026');
    const at = qualifying.parts[1].start / 10;
    const statusOf = (driver: number, own: typeof timeline) =>
      qualifyingTowerAt(own, at).rows.find(row => row.driver === driver)!.status;
    const stopped = {
      ...timeline,
      qualifying: { ...qualifying, stopped: [[100, 12]] as [number, number][] }
    };
    expect(statusOf(12, stopped)).toBe('out');
    const unseen = { ...timeline, progress: { ...timeline.progress, 12: new Float32Array() } };
    const absent = { ...unseen, laps: { ...timeline.laps, 12: [] } };
    expect(statusOf(12, absent)).toBe('garage');
    // Only its positions are missing: it still sets times
    expect(statusOf(12, { ...unseen, pits: {} })).toBe('running');
  });
});

describe('the feed', () => {
  it('names a deleted lap by the number the driver’s laps have', () => {
    // Race control's "CAR 14 (ALO) LAP DELETED - TRACK LIMITS AT TURN 9 LAP 3"
    const { timeline } = load('british2026');
    expect(qualifyingFeed(timeline).map(({ text }) => text)).toContainEqual(
      expect.stringMatching(/lap deleted: track limits at turn 9, lap 2$/)
    );
  });

  it('gives each event the part and the time left, and says who is out', () => {
    const { timeline } = load('british2026');
    const feed = qualifyingFeed(timeline);
    expect(feed.every(({ at }) => /^Q[123] \d+:\d\d$/.test(at ?? ''))).toBe(true);
    expect(feed.find(({ text }) => text.startsWith('Out in Q1'))?.text).toBe(
      'Out in Q1: D31, D77, D43, D11, D18, D14'
    );
    expect(feed.some(({ text }) => /^Session (started|finished)$/.test(text))).toBe(false);
  });
});
