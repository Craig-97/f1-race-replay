import { Driver, SessionResult } from '~/lib/openf1';
import { QualifyingExit, QualifyingRow } from '~/lib/season';
import { entrant } from './entrant';

type Times = QualifyingRow['times'];

const SESSIONS = [0, 1, 2] as const;

const best = (rows: { times: Times }[], session: 0 | 1 | 2) =>
  Math.min(...rows.map(row => row.times[session] ?? Infinity));

/* Ten cars reach Q3; the rest of the field goes out in equal halves in Q1 and Q2 */
const Q3_CARS = 10;

/*
 * Which part a place went out in, by its place alone: a driver who reached Q2 but set no time in it
 * went out in Q2, though their times stop at Q1
 */
const exitAt = (position: number | null, { cars }: { cars: number }): QualifyingExit => {
  const inQ2 = Q3_CARS + Math.floor((cars - Q3_CARS) / 2);
  if (position === null || position > inQ2) return 'Q1';
  return position > Q3_CARS ? 'Q2' : null;
};

/* A qualifying session's result, in order; drivers with no place last, in OpenF1's order */
export const buildQualifying = ({
  results,
  drivers
}: {
  results: SessionResult[];
  drivers: Driver[];
}): QualifyingRow[] => {
  const driversByNumber = new Map(drivers.map(driver => [driver.driverNumber, driver]));
  const rows = results
    .toSorted((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity))
    .map(result => ({
      position: result.position,
      ...entrant(result.driverNumber, driversByNumber.get(result.driverNumber)),
      times: SESSIONS.map(session => result.qualifyingTimes?.[session] ?? null) as Times
    }));
  const bests = SESSIONS.map(session => best(rows, session));

  return rows.map(row => {
    const last = SESSIONS.findLast(session => row.times[session] !== null);
    const behind = last === undefined ? 0 : row.times[last]! - bests[last];
    return {
      ...row,
      fastest: SESSIONS.map(
        session => row.times[session] !== null && row.times[session] === bests[session]
      ) as QualifyingRow['fastest'],
      gap: behind > 0 ? Math.round(behind * 1000) / 1000 : null,
      exit: exitAt(row.position, { cars: rows.length })
    };
  });
};
