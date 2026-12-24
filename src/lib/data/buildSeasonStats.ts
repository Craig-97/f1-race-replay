import {
  Driver,
  DriverStanding,
  SessionResult,
  StartingGridPlace,
  TeamStanding
} from '~/lib/openf1';
import { resultStatus } from '~/lib/replay';
import {
  FALLBACK_TEAM_COLOUR,
  Race,
  SeasonDriver,
  SeasonResult,
  SeasonStats,
  SeasonTeam
} from '~/lib/season';
import { entrant } from './entrant';

interface SeasonRows {
  year: number;
  /* The finished races, in order */
  races: Race[];
  /* Of every race and sprint in `races` */
  results: SessionResult[];
  drivers: Driver[];
  grids: StartingGridPlace[];
  /* Of every meeting in `races` */
  driverStandings: DriverStanding[];
  teamStandings: TeamStanding[];
}

type Standing = Pick<DriverStanding, 'sessionKey' | 'positionCurrent' | 'pointsCurrent'>;

/* By place, first to last */
const RACE_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const SPRINT_POINTS = [8, 7, 6, 5, 4, 3, 2, 1];

/*
 * A result's points. OpenF1 lacks those of some 2023 scorers, so theirs come from their place, or
 * from what the championship gained if that is more (a fastest lap's). Never from the championship
 * alone: it can still count points that a disqualification took away.
 */
const pointsOf = (
  row: SessionResult,
  { standing, isSprint }: { standing: DriverStanding | undefined; isSprint: boolean }
) => {
  if (row.points > 0 || row.position === null || resultStatus(row) !== 'finished')
    return row.points;
  const byPlace = (isSprint ? SPRINT_POINTS : RACE_POINTS)[row.position - 1];
  if (byPlace === undefined) return row.points;
  return Math.max(byPlace, (standing?.pointsCurrent ?? 0) - (standing?.pointsStart ?? 0));
};

/* Championship points after each race, and where that left them after the last one */
const overSeason = (races: Race[], standings: Standing[]) => {
  const bySession = new Map(standings.map(row => [row.sessionKey, row]));
  const rows = races.map(race => bySession.get(race.sessionKey));
  return {
    position: rows.at(-1)?.positionCurrent ?? null,
    points: rows.findLast(row => row !== undefined)?.pointsCurrent ?? 0,
    pointsByRound: rows.map(row => row?.pointsCurrent ?? null)
  };
};

const byPlace = <T extends Pick<SeasonDriver, 'position' | 'points'>>(a: T, b: T) =>
  (a.position ?? Infinity) - (b.position ?? Infinity) || b.points - a.points;

const countUpTo = (results: (SeasonResult | null)[], place: number) =>
  results.filter(result => result?.position != null && result.position <= place).length;

/*
 * A season's championships and every driver's results, round by round. A driver is one entry all
 * season, by their code: a stand-in who comes back with a number of their own (Bearman, 2024) is
 * still one driver.
 */
export const buildSeasonStats = ({
  year,
  races,
  results,
  drivers,
  grids,
  driverStandings,
  teamStandings
}: SeasonRows): SeasonStats => {
  const order = new Map(
    races.flatMap(({ sessionKey, sprint }, index) => [
      [sessionKey, index],
      ...(sprint ? [[sprint.sessionKey, index] as const] : [])
    ]) as [number, number][]
  );
  const inOrder = drivers.toSorted(
    (a, b) => (order.get(a.sessionKey) ?? 0) - (order.get(b.sessionKey) ?? 0)
  );
  const codeOf = new Map(inOrder.map(driver => [driver.driverNumber, driver.code]));
  const latest = new Map(inOrder.map(driver => [driver.code, driver]));
  const entry = (driverNumber: number) => codeOf.get(driverNumber) ?? String(driverNumber);

  const standingsByCode = Map.groupBy(driverStandings, row => entry(row.driverNumber));
  const resultsByCode = Map.groupBy(results, row => entry(row.driverNumber));
  const gridOf = new Map(
    grids.map(place => [`${place.sessionKey}:${place.driverNumber}`, place.position])
  );
  const numbers = new Map(
    [...driverStandings, ...results].map(row => [entry(row.driverNumber), row.driverNumber])
  );

  const seasonDrivers = [...numbers].map(([code, driverNumber]): SeasonDriver => {
    const bySession = new Map(resultsByCode.get(code)?.map(row => [row.sessionKey, row]));
    const standings = standingsByCode.get(code) ?? [];
    const resultIn = (
      session: Pick<Race, 'sessionKey' | 'qualifyingKey'> | null,
      { isSprint = false } = {}
    ) => {
      const row = session && bySession.get(session.sessionKey);
      if (!row) return null;
      const grid = gridOf.get(`${session.qualifyingKey}:${row.driverNumber}`) ?? null;
      const standing = standings.find(({ sessionKey }) => sessionKey === session.sessionKey);
      const points = pointsOf(row, { standing, isSprint });
      return { position: row.position, status: resultStatus(row), grid, points };
    };
    const { name, surname, team, teamColour } = entrant(driverNumber, latest.get(code));
    const raceResults = races.map(race => resultIn(race));
    return {
      code,
      name,
      surname,
      team,
      teamColour,
      photo: latest.get(code)?.photo ?? null,
      ...overSeason(races, standings),
      wins: countUpTo(raceResults, 1),
      podiums: countUpTo(raceResults, 3),
      results: raceResults,
      sprints: races.map(race => resultIn(race.sprint, { isSprint: true }))
    };
  });

  const colours = new Map(inOrder.map(driver => [driver.teamName, driver.teamColour]));
  const teamOf = new Map(
    drivers.map(driver => [`${driver.sessionKey}:${driver.driverNumber}`, driver.teamName])
  );
  const raceKeys = new Set(races.map(race => race.sessionKey));
  const winners = results
    .filter(row => row.position === 1 && raceKeys.has(row.sessionKey))
    .map(row => teamOf.get(`${row.sessionKey}:${row.driverNumber}`));
  const teams = [...Map.groupBy(teamStandings, row => row.teamName)].map(
    ([team, rows]): SeasonTeam => ({
      team,
      teamColour: colours.get(team) ?? FALLBACK_TEAM_COLOUR,
      ...overSeason(races, rows),
      wins: winners.filter(winner => winner === team).length
    })
  );

  return {
    year,
    rounds: races.map(({ round, slug, name, countryCode, sprint }) => ({
      round: round!,
      slug: slug!,
      name,
      countryCode,
      hasSprint: sprint !== null && sprint.status !== 'cancelled'
    })),
    drivers: seasonDrivers.toSorted(byPlace),
    teams: teams.toSorted(byPlace)
  };
};
