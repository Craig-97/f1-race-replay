import 'server-only';
import { getDrivers, getMeetings, getSessionResults, getSessions } from '~/lib/openf1';
import { Race } from '~/lib/season';
import { buildSeason } from './buildSeason';

/*
 * A season's races from OpenF1 at `now` (epoch ms), uncached. Four requests: sessions and meetings,
 * then P1 results and drivers for the races and sprints that have ended. Shared by `getSeason`'s cached fill
 * and the seasons script, so the committed data is built exactly as the app builds a season.
 */
export const loadSeason = async ({ year, now }: { year: number; now: number }): Promise<Race[]> => {
  const [sessions, meetings] = await Promise.all([getSessions({ year }), getMeetings({ year })]);
  const endedKeys = sessions
    .filter(session => session.sessionName === 'Race' || session.sessionName === 'Sprint')
    .filter(session => !session.isCancelled && session.endTime <= now)
    .map(session => session.sessionKey);
  const [results, drivers] = await Promise.all([
    getSessionResults({ sessionKey: endedKeys, position: 1 }),
    getDrivers({ sessionKey: endedKeys })
  ]);
  return buildSeason({ year, sessions, meetings, results, drivers, now });
};
