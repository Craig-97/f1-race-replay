import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import {
  Driver,
  getDrivers,
  getDriverStandings,
  getTeamStandings,
  measureOpenF1Usage
} from '~/lib/openf1';
import { cachedResultMayChange, RaceStandings } from '~/lib/season';
import { absentDriverNumbers, buildDriverStandings, buildTeamStandings } from './buildStandings';
import { getCommittedResults } from './committedRaces';
import { getRaceResult } from './raceResult';
import { resultOptions } from './resultOptions';
import { rethrowFresh } from './rethrowFresh';
import { getSeason } from './season';

interface StandingsOptions {
  year: number;
  sessionKey: number;
}

/*
 * This season's entries, up to and including this weekend (a sprint-only driver), of drivers in
 * the standings who aren't in the race's classification, for their names; null when the lookup
 * failed (it is retried with the next refresh)
 */
const findAbsentDrivers = async ({
  driverNumbers,
  meetingKey
}: {
  driverNumbers: number[];
  meetingKey: { gte: number; lte: number };
}): Promise<Driver[] | null> => {
  if (driverNumbers.length === 0) return [];
  try {
    return await getDrivers({ driverNumber: driverNumbers, meetingKey });
  } catch {
    return null;
  }
};

/*
 * The race, the race before it and what both championships are built from: the season (cached),
 * the standings rows for both meetings, the race's classification (cached) and the names of
 * drivers who didn't race. Uncached: `fetchRaceStandings` caches what it builds from them.
 */
const loadStandingsRows = async ({ year, sessionKey }: StandingsOptions) => {
  // Nested cached reads fail with a new error, so the standings entry isn't stored holding theirs
  // (`rethrowFresh`)
  const season = await getSeason(year).catch(error =>
    rethrowFresh(`Standings ${sessionKey}: season ${year}`, error)
  );
  const race = season.find(candidate => candidate.sessionKey === sessionKey);
  if (!race?.round) throw new Error(`No race ${sessionKey} in ${year}`);
  const { round } = race;
  // Rounds skip cancelled races, so the round before is the previous race that ran
  const previous = season.find(candidate => candidate.round === round - 1);
  const first = season.find(candidate => candidate.round === 1) ?? race;

  const meetingKey = previous ? [previous.meetingKey, race.meetingKey] : race.meetingKey;
  const [driverRows, teamRows, classification] = await Promise.all([
    getDriverStandings({ meetingKey }),
    getTeamStandings({ meetingKey }),
    getRaceResult(resultOptions(race)).catch(error =>
      rethrowFresh(`Standings ${sessionKey}: race result`, error)
    )
  ]);
  const absentDrivers = await findAbsentDrivers({
    driverNumbers: absentDriverNumbers({
      rows: driverRows,
      raceSessionKey: sessionKey,
      classification
    }),
    meetingKey: { gte: first.meetingKey, lte: race.meetingKey }
  });
  return { race, round, previous, driverRows, teamRows, classification, absentDrivers };
};

/*
 * Both championships after a finished race, compared with the previous race. Two OpenF1 requests
 * (both meetings in each), plus one when a driver in the standings didn't race. Kept for good once
 * both tables are in, every name was looked up and the cached classification it read can't change
 * any more (`cachedResultMayChange`); rechecked hourly until then. Throws when OpenF1 fails on the
 * standings, so nothing is cached.
 */
const fetchRaceStandings = async ({
  year,
  sessionKey
}: StandingsOptions): Promise<RaceStandings> => {
  'use cache: remote';
  cacheTag(`race-${sessionKey}`);

  // Measured from the top, so the season lookup falls inside the fill's deadline too. A cold
  // season is its own cached fill and counts its own requests.
  const { race, round, previous, driverRows, teamRows, classification, absentDrivers } =
    await measureOpenF1Usage(() => loadStandingsRows({ year, sessionKey }), {
      scope: 'standings',
      key: sessionKey
    });

  const sources = <S extends { meetingKey: number; sessionKey: number }>(rows: S[]) => ({
    rows: rows.filter(row => row.meetingKey === race.meetingKey),
    raceSessionKey: sessionKey,
    previousRows: previous ? rows.filter(row => row.sessionKey === previous.sessionKey) : []
  });
  const drivers = buildDriverStandings({
    ...sources(driverRows),
    classification,
    absentDrivers: absentDrivers ?? []
  });
  const teams = buildTeamStandings({ ...sources(teamRows), classification });

  const compared = [...(drivers ?? []), ...(teams ?? [])].some(
    row => row.previousPosition !== null
  );
  const includesSprint = [...driverRows, ...teamRows].some(
    row => row.meetingKey === race.meetingKey && row.sessionKey !== sessionKey
  );

  const complete = drivers && teams && absentDrivers;
  if (complete && !cachedResultMayChange(race.endsAt, Date.now())) cacheLife('max');
  else cacheLife('hours');
  return {
    round,
    previousRound: compared && previous ? previous.round : null,
    includesSprint,
    drivers,
    teams
  };
};

/* Both championships after a finished race: committed (`committedRaces`), else from OpenF1 */
export const getRaceStandings = async (race: StandingsOptions): Promise<RaceStandings> =>
  getCommittedResults(race.sessionKey).standings ?? fetchRaceStandings(race);
