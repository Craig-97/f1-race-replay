import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { getDrivers, getSessionResults, measureOpenF1Usage } from '~/lib/openf1';
import {
  isPractice,
  PracticeKind,
  Race,
  resultMayChange,
  SETTLING_MS,
  WeekendResults
} from '~/lib/season';
import { buildPractice } from './buildPractice';
import { buildQualifying } from './buildQualifying';
import { getCommittedWeekend } from './committedRaces';

interface Options {
  /* The Grand Prix: its weekend's results are kept with it */
  sessionKey: number;
  /* The Grand Prix's end (ISO) */
  endsAt: string;
  /* The sessions that have been run. Part of the key, so a session ending asks again at once */
  sessions: { kind: PracticeKind | 'sprint-qualifying'; sessionKey: number; endsAt: string }[];
}

/*
 * Two OpenF1 requests for the whole weekend, shared by its practice and sprint qualifying pages.
 * Kept for good once the Grand Prix's result is final and every session has one (for weeks if
 * OpenF1 has a gap by then), for hours until then, and for minutes while a session run in the
 * last day has none yet.
 */
const fetchWeekendResults = async ({
  sessionKey,
  endsAt,
  sessions
}: Options): Promise<WeekendResults> => {
  'use cache: remote';
  cacheTag(`race-${sessionKey}`);

  const keys = sessions.map(session => session.sessionKey);
  const [results, drivers] = await measureOpenF1Usage(
    () => Promise.all([getSessionResults({ sessionKey: keys }), getDrivers({ sessionKey: keys })]),
    { scope: 'weekend', key: sessionKey }
  );
  const now = Date.now();
  const year = new Date(endsAt).getUTCFullYear();
  const built = sessions.map(({ kind, ...session }) => {
    const own = {
      results: results.filter(row => row.sessionKey === session.sessionKey),
      drivers: drivers.filter(row => row.sessionKey === session.sessionKey)
    };
    const rows = isPractice(kind) ? buildPractice(own) : buildQualifying({ ...own, year });
    const complete = rows.some(row => row.position === 1) && own.drivers.length > 0;
    return { kind, rows, complete, endsAt: session.endsAt };
  });
  const missing = built.filter(({ complete }) => !complete);
  const awaited = missing.some(session => now < Date.parse(session.endsAt) + SETTLING_MS);
  if (awaited) cacheLife('minutes');
  else if (resultMayChange(endsAt, now)) cacheLife('hours');
  else if (missing.length > 0) cacheLife('weeks');
  else cacheLife('max');
  return Object.fromEntries(built.map(({ kind, rows }) => [kind, rows])) as WeekendResults;
};

/*
 * A weekend's practice and sprint qualifying results, for the sessions run so far: committed
 * (`committedRaces`), else from OpenF1. A session OpenF1 has no result for is an empty list.
 */
export const getWeekendResults = async (
  race: Pick<Race, 'sessionKey' | 'endsAt' | 'sessions'>
): Promise<WeekendResults> => {
  const committed = getCommittedWeekend(race.sessionKey);
  if (committed) return committed;
  const sessions = race.sessions.flatMap(({ kind, sessionKey, endsAt, status }) =>
    status === 'finished' && (isPractice(kind) || kind === 'sprint-qualifying')
      ? [{ kind, sessionKey, endsAt }]
      : []
  );
  if (sessions.length === 0) return {};
  return fetchWeekendResults({ sessionKey: race.sessionKey, endsAt: race.endsAt, sessions });
};
