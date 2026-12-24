import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { cacheLife, cacheTag } from 'next/cache';
import {
  getDrivers,
  getDriverStandings,
  getSessionResults,
  getStartingGrid,
  getTeamStandings,
  measureOpenF1Usage
} from '~/lib/openf1';
import { seasonIsFinal, SeasonStats, weekendRaces } from '~/lib/season';
import { buildSeasonStats } from './buildSeasonStats';
import { rethrowFresh } from './rethrowFresh';
import { getSeason } from './season';

/* A race or sprint without a P1, or without standings, is still being filled in by OpenF1 */
const isComplete = ({ rounds, drivers, teams }: SeasonStats) =>
  rounds.every(
    ({ hasSprint }, index) =>
      drivers.some(driver => driver.results[index]?.position === 1) &&
      (!hasSprint || drivers.some(driver => driver.sprints[index]?.position === 1)) &&
      drivers.some(driver => driver.pointsByRound[index] !== null) &&
      teams.some(team => team.pointsByRound[index] !== null)
  );

/*
 * A season's championships so far, from its finished races; null before the first. Five OpenF1
 * requests, each for the whole season. Kept for good once the season is over and nothing is
 * missing; rechecked hourly until then.
 */
export const fetchSeasonStats = async (year: number): Promise<SeasonStats | null> => {
  'use cache: remote';
  cacheTag(`season-${year}`);

  const season = await getSeason(year).catch(error =>
    rethrowFresh(`Season stats ${year}: season`, error)
  );
  const races = season.filter(race => race.status === 'finished');
  if (races.length === 0) {
    cacheLife('hours');
    return null;
  }
  const meetingKey = races.map(race => race.meetingKey);
  const sessions = races.flatMap(weekendRaces).filter(race => race.status === 'finished');
  const sessionKey = sessions.map(session => session.sessionKey);
  const gridKeys = sessions.flatMap(session => session.qualifyingKey ?? []);
  const [results, drivers, grids, driverStandings, teamStandings] = await measureOpenF1Usage(
    () =>
      Promise.all([
        getSessionResults({ sessionKey }),
        getDrivers({ sessionKey }),
        gridKeys.length > 0 ? getStartingGrid({ sessionKey: gridKeys }) : [],
        getDriverStandings({ meetingKey }),
        getTeamStandings({ meetingKey })
      ]),
    { scope: 'season-stats', key: year }
  );
  const stats = buildSeasonStats({
    year,
    races,
    results,
    drivers,
    grids,
    driverStandings,
    teamStandings
  });
  if (isComplete(stats) && seasonIsFinal(season, Date.now())) cacheLife('max');
  else cacheLife('hours');
  return stats;
};

/*
 * Finished seasons' championships, written by `npm run data:races`. Read synchronously, as
 * `committedRaces` does and for the same reason.
 */
const committed = (year: number): SeasonStats | undefined => {
  const file = path.join(process.cwd(), 'src/data/standings', `${year}.json`);
  return fs.existsSync(file)
    ? (JSON.parse(fs.readFileSync(file, 'utf8')) as SeasonStats)
    : undefined;
};

/* A season's championships round by round: committed, else from OpenF1; null before its first race */
export const getSeasonStats = async (year: number): Promise<SeasonStats | null> =>
  committed(year) ?? fetchSeasonStats(year);
