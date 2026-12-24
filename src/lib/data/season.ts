import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { measureOpenF1Usage } from '~/lib/openf1';
import {
  cachedResultMayChange,
  FIRST_SEASON,
  isQualifying,
  isSettling,
  pickLatestRace,
  Race,
  seasonIsFinal,
  sprintIsDone,
  sprintRace,
  weekendIsSettling,
  ReplaySession,
  replaySessions
} from '~/lib/season';
import { getFinishedSeason } from './finishedSeasons';
import { loadSeason } from './loadSeason';

// Part of the shared entry's key: raise it when `Race` gains a field, or an entry an older deploy
// left behind would be read without it. 2: `sessions`
const SEASON_SHAPE = 2;

const currentYear = () => new Date().getUTCFullYear();

/*
 * A season's races from OpenF1, in calendar order with status and winner (`loadSeason`, four
 * requests). "Now" is read here, so it is frozen into the entry: `max` once every race is settled
 * and no winner can change (`seasonIsFinal`), `minutes` while a race is running or waiting to count
 * as finished (see `isSettling`), `hours` otherwise. Kept in the shared remote cache: every race
 * lookup reads it, so a new instance (and a deploy, if the cache keeps entries across deployments)
 * doesn't ask OpenF1 for each season again.
 */
const fetchSeason = async ({ year }: { year: number; shape: number }): Promise<Race[]> => {
  'use cache: remote';
  cacheTag(`season-${year}`);

  const now = Date.now();
  // Don't ask OpenF1 about years we never show (any number can arrive from a URL)
  if (!Number.isInteger(year) || year < FIRST_SEASON || year > new Date(now).getUTCFullYear()) {
    cacheLife('hours');
    return [];
  }

  const races = await measureOpenF1Usage(() => loadSeason({ year, now }), {
    scope: 'season',
    key: year
  });
  if (seasonIsFinal(races, now)) cacheLife('max');
  else if (races.some(race => weekendIsSettling(race, now))) cacheLife('minutes');
  else cacheLife('hours');
  return races;
};

/*
 * A season's races in calendar order with status and winner: a finished season from the committed
 * data (src/data/seasons.json, no request), any other from OpenF1 through the cached
 * `fetchSeason`. Not cached itself: committed seasons are already in the bundle.
 */
export const getSeason = async (year: number): Promise<Race[]> =>
  getFinishedSeason(year) ?? fetchSeason({ year, shape: SEASON_SHAPE });

/* Seasons from 2023 to the current UTC year that have at least one race session */
export const getSeasonYears = async (): Promise<number[]> => {
  'use cache';
  cacheLife('days');
  cacheTag('seasons');

  const years = Array.from(
    { length: currentYear() - FIRST_SEASON + 1 },
    (_, index) => FIRST_SEASON + index
  );
  const seasons = await Promise.all(years.map(year => getSeason(year)));
  return years.filter((_, index) => seasons[index].length > 0);
};

/*
 * The finished race with the greatest end time this season (or last season, before this one's
 * first race is finished). Hourly, but every minute while a race is settling, so a new race takes
 * over a few minutes after it counts as finished (30 minutes after `date_end`, with a result).
 */
export const getLatestRace = async (): Promise<Race | null> => {
  'use cache';
  cacheTag('latest-race');

  const now = Date.now();
  const year = new Date(now).getUTCFullYear();
  const [current, previous] = await Promise.all([getSeason(year), getSeason(year - 1)]);
  if (current.some(race => isSettling(race, now))) cacheLife('minutes');
  else cacheLife('hours');
  return pickLatestRace({ current, previous }) ?? null;
};

/*
 * The race with this slug in the season, or null. A finished race, its sprint too, is kept for
 * good once the cached season it read can't have a changed winner any more
 * (`cachedResultMayChange`). A settling race is rechecked every minute, anything else hourly.
 */
export const getRace = async (year: number, slug: string): Promise<Race | null> => {
  'use cache';
  cacheTag(`season-${year}`);

  const now = Date.now();
  const race = (await getSeason(year)).find(candidate => candidate.slug === slug) ?? null;
  const finished = race?.status === 'finished' && sprintIsDone(race);
  if (finished && !cachedResultMayChange(race.endsAt, now)) cacheLife('max');
  else if (race && weekendIsSettling(race, now)) cacheLife('minutes');
  else cacheLife('hours');
  return race;
};

/*
 * The last finished sprint, with the Grand Prix whose weekend it was in: the one whose replay page
 * is built ahead
 */
export const getLatestSprint = async (): Promise<Race | null> => {
  const newest = (await getSeasonYears()).toReversed();
  for (const year of newest) {
    const race = (await getSeason(year)).findLast(
      candidate => sprintRace(candidate)?.status === 'finished'
    );
    if (race) return race;
  }
  return null;
};

/*
 * The race or sprint with this session key in any season we show, or null. Searches the committed finished
 * seasons first (no request), then the others newest first, so an older race costs no season
 * requests and an unknown key costs OpenF1 nothing once the current season is cached. Its own
 * lifetime (not the seasons'): `max` for a finished race whose winner can't change any more in
 * the cached season it read (`cachedResultMayChange`), so a finished replay is kept for good;
 * `hours` until then; anything else is rechecked after a minute (the season itself refreshes
 * hourly).
 */
export const getRaceBySessionKey = async (sessionKey: number): Promise<Race | null> => {
  const session = await getReplaySession(sessionKey);
  return session && !isQualifying(session.kind) ? session.race : null;
};

/* As `getRaceBySessionKey`, but any session that can have a replay: qualifying too */
export const getReplaySession = async (sessionKey: number): Promise<ReplaySession | null> => {
  'use cache';
  cacheTag(`replay-${sessionKey}`);

  const latest = currentYear();
  const years = Array.from({ length: latest - FIRST_SEASON + 1 }, (_, index) => latest - index);
  const committed = (year: number) => getFinishedSeason(year) !== undefined;
  // Committed seasons first (no request), then the rest newest first
  const order = [...years.filter(committed), ...years.filter(year => !committed(year))];
  let session: ReplaySession | null = null;
  for (const year of order) {
    session =
      (await getSeason(year))
        .flatMap(replaySessions)
        .find(candidate => candidate.race.sessionKey === sessionKey) ?? null;
    if (session) break;
  }
  const race = session?.race;
  if (race) cacheTag(`season-${race.year}`);
  if (race?.status !== 'finished') cacheLife('minutes');
  else if (!cachedResultMayChange(race.endsAt, Date.now())) cacheLife('max');
  else cacheLife('hours');
  return session;
};
