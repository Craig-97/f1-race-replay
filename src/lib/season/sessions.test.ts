import { isUnderWay, newestSession, weekendIsSettling } from './sessions';
import { Race, RaceStatus, SessionKind, WeekendSession } from './types';
import seasons from '~/data/seasons.json';
import { makeRace } from '~/test/races';

const END = Date.parse('2026-03-13T04:30:00Z');
const session = (kind: SessionKind, status: RaceStatus): WeekendSession => ({
  kind,
  status,
  sessionKey: 1,
  startsAt: '2026-03-13T03:30:00Z',
  endsAt: new Date(END).toISOString()
});
const weekend = (...sessions: WeekendSession[]) =>
  makeRace({ status: 'upcoming', winner: undefined, sessions });

describe('a weekend’s sessions', () => {
  it('are under way from the first one run until the race has finished', () => {
    expect(isUnderWay(weekend(session('practice-1', 'pending')))).toBe(false);
    const started = weekend(session('practice-1', 'finished'), session('race', 'upcoming'));
    expect(isUnderWay(started)).toBe(true);
    expect(newestSession(started)?.kind).toBe('practice-1');
    expect(isUnderWay({ ...started, status: 'finished' })).toBe(false);
  });

  it('settle while one is running or has just ended', () => {
    const race = weekend(session('practice-1', 'pending'));
    expect(weekendIsSettling(race, END)).toBe(true);
    expect(weekendIsSettling(race, END + 25 * 3_600_000)).toBe(false);
    expect(weekendIsSettling(weekend(session('practice-1', 'finished')), END)).toBe(false);
  });

  // Data copied before the start goes on saying `upcoming`
  it('settle by the clock, from an hour before the start, whatever the copy says', () => {
    const start = END - 3_600_000;
    const race = weekend(session('practice-1', 'upcoming'));
    expect(weekendIsSettling(race, start - 3_600_000 - 1)).toBe(false);
    expect(weekendIsSettling(race, start - 3_600_000)).toBe(true);
    expect(weekendIsSettling(race, END)).toBe(true);
  });
});

describe('the committed seasons', () => {
  const races = Object.values(seasons as unknown as Record<string, Race[]>).flat();
  const NORMAL = ['practice-1', 'practice-2', 'practice-3', 'qualifying', 'race'];

  it('hold every session of each weekend in the order it was run, and none of a cancelled one', () => {
    expect(races.length).toBeGreaterThan(90);
    races.forEach(({ status, sprint, sessions, name, year }) => {
      const label = `${year} ${name}`;
      const kinds = sessions.map(({ kind }) => kind);
      if (status === 'cancelled') return expect(kinds, label).toEqual([]);
      const starts = sessions.map(({ startsAt }) => Date.parse(startsAt));
      expect(starts, label).toEqual(starts.toSorted((a, b) => a - b));
      if (!sprint) return expect(kinds, label).toEqual(NORMAL);
      expect(kinds.toSorted(), label).toEqual(
        ['practice-1', 'qualifying', 'race', 'sprint', 'sprint-qualifying'].toSorted()
      );
    });
  });
});
