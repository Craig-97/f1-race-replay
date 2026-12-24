import { sprintRace } from './sprint';
import { isSettling } from './status';
import { PracticeKind, Race, SessionKind, WeekendSession } from './types';

export const SESSION_LABELS: Record<SessionKind, string> = {
  'practice-1': 'Practice 1',
  'practice-2': 'Practice 2',
  'practice-3': 'Practice 3',
  'sprint-qualifying': 'Sprint qualifying',
  sprint: 'Sprint',
  qualifying: 'Qualifying',
  race: 'Race'
};

export const isPractice = (kind: SessionKind): kind is PracticeKind => kind.startsWith('practice-');

/* Whether a weekend has this session, and it has been run */
export const hasSession = (race: Race, kind: SessionKind) =>
  race.sessions.some(session => session.kind === kind && session.status === 'finished');

/* The last session of a weekend that has been run; undefined before the first */
export const newestSession = (race: Race): WeekendSession | undefined =>
  race.sessions.findLast(session => session.status === 'finished');

/* The Grand Prix has no result yet, but the weekend already has a session to show */
export const isUnderWay = (race: Race) =>
  race.status !== 'finished' && newestSession(race) !== undefined;

/*
 * Whether any session of a weekend is running or about to count as finished (`isSettling`): data
 * that holds the race is cached for minutes then
 */
export const weekendIsSettling = (race: Race, now: number) =>
  [race, sprintRace(race), ...race.sessions].some(own => own !== null && isSettling(own, now));
