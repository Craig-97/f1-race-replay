import { Driver, DriverStanding, TeamStanding } from '~/lib/openf1';
import {
  ClassificationRow,
  driverName,
  driverSurname,
  DriverStandingRow,
  FALLBACK_TEAM_COLOUR,
  StandingChange,
  TeamStandingRow
} from '~/lib/season';

type Standing = DriverStanding | TeamStanding;

interface Sources<S extends Standing> {
  /* This meeting's rows: the race session, and the sprint on a sprint weekend */
  rows: S[];
  raceSessionKey: number;
  /* The previous race session's rows; empty when there's no previous race or OpenF1 has none */
  previousRows: S[];
}

interface Before {
  position: number;
  points: number;
}

/*
 * Each standing before the weekend: the previous race's final standings, else the start of this
 * meeting's first points session. Standings with no position count as none (2023 round 1).
 */
const standingsBefore = <S extends Standing, K>({
  rows,
  previousRows,
  keyOf
}: Sources<S> & { keyOf: (row: S) => K }) => {
  const firstSession = Math.min(...rows.map(row => row.sessionKey));
  const before: [K, number | null, number | null][] =
    previousRows.length > 0
      ? previousRows.map(row => [keyOf(row), row.positionCurrent, row.pointsCurrent])
      : rows
          .filter(row => row.sessionKey === firstSession)
          .map(row => [keyOf(row), row.positionStart, row.pointsStart]);
  return new Map(
    before.flatMap(([key, position, points]): [K, Before][] =>
      position === null ? [] : [[key, { position, points: points ?? 0 }]]
    )
  );
};

const byPosition = (a: Standing, b: Standing) =>
  (a.positionCurrent ?? Infinity) - (b.positionCurrent ?? Infinity) ||
  (b.pointsCurrent ?? 0) - (a.pointsCurrent ?? 0);

/* The race session's standings in order, each with its change over the weekend; null if none */
const standingChanges = <S extends Standing, K>(
  sources: Sources<S> & { keyOf: (row: S) => K }
): [S, StandingChange][] | null => {
  const after = sources.rows.filter(row => row.sessionKey === sources.raceSessionKey);
  if (after.length === 0) return null;
  const before = standingsBefore(sources);
  return after.toSorted(byPosition).map(row => {
    const previous = before.get(sources.keyOf(row));
    const points = row.pointsCurrent ?? 0;
    return [
      row,
      {
        position: row.positionCurrent,
        previousPosition: previous?.position ?? null,
        points,
        previousPoints: previous?.points ?? null,
        pointsGained: points - (previous?.points ?? 0)
      }
    ];
  });
};

/* Drivers in the race session's standings who aren't in the race's classification */
export const absentDriverNumbers = ({
  rows,
  raceSessionKey,
  classification
}: {
  rows: DriverStanding[];
  raceSessionKey: number;
  classification: ClassificationRow[];
}) => {
  const raced = new Set(classification.map(row => row.driverNumber));
  return rows
    .filter(row => row.sessionKey === raceSessionKey && !raced.has(row.driverNumber))
    .map(row => row.driverNumber);
};

/* Each driver's latest entry: the greatest meeting, then session (keys aren't in date order) */
const latestEntries = (drivers: Driver[]) => {
  const latest = new Map<number, Driver>();
  for (const driver of drivers) {
    const current = latest.get(driver.driverNumber);
    const isLater =
      !current ||
      driver.meetingKey > current.meetingKey ||
      (driver.meetingKey === current.meetingKey && driver.sessionKey > current.sessionKey);
    if (isLater) latest.set(driver.driverNumber, driver);
  }
  return latest;
};

/*
 * The drivers' championship after the race, with changes over the weekend. Names come from the
 * race's classification, then from `absentDrivers` (earlier entries of drivers who didn't race),
 * then "Car n". Null when OpenF1 has no standings for the race session yet.
 */
export const buildDriverStandings = ({
  classification,
  absentDrivers,
  ...sources
}: Sources<DriverStanding> & {
  classification: ClassificationRow[];
  absentDrivers: Driver[];
}): DriverStandingRow[] | null => {
  const classified = new Map(classification.map(row => [row.driverNumber, row]));
  const absent = latestEntries(absentDrivers);
  return (
    standingChanges({ ...sources, keyOf: row => row.driverNumber })?.map(([row, change]) => {
      const { driverNumber } = row;
      const result = classified.get(driverNumber);
      if (result) {
        const { code, name, surname, team, teamColour } = result;
        return { ...change, driverNumber, code, name, surname, team, teamColour, raced: true };
      }
      const driver = absent.get(driverNumber);
      const name = driver ? driverName(driver.fullName) : `Car ${driverNumber}`;
      return {
        ...change,
        driverNumber,
        code: driver?.code ?? String(driverNumber),
        name,
        surname: driver ? driverSurname(driver) : name,
        team: driver?.teamName ?? '',
        teamColour: driver?.teamColour ?? FALLBACK_TEAM_COLOUR,
        raced: false
      };
    }) ?? null
  );
};

/*
 * The constructors' championship after the race, with changes over the weekend. Colours come
 * from the race's classification. Null when OpenF1 has no standings for the race session yet.
 */
export const buildTeamStandings = ({
  classification,
  ...sources
}: Sources<TeamStanding> & { classification: ClassificationRow[] }): TeamStandingRow[] | null => {
  const colours = new Map(classification.map(row => [row.team, row.teamColour]));
  return (
    standingChanges({ ...sources, keyOf: row => row.teamName })?.map(([row, change]) => ({
      ...change,
      team: row.teamName,
      teamColour: colours.get(row.teamName) ?? FALLBACK_TEAM_COLOUR
    })) ?? null
  );
};
