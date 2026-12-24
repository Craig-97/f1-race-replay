import { Driver, SessionResult } from '~/lib/openf1';
import { QualifyingExit, QualifyingRow } from '~/lib/season';
import { entrant } from './entrant';

type Times = QualifyingRow['times'];

const SESSIONS = [0, 1, 2] as const;

const best = (rows: { times: Times }[], session: 0 | 1 | 2) =>
  Math.min(...rows.map(row => row.times[session] ?? Infinity));

/* Ten cars reach Q3; the rest go out in equal halves: 5 and 5 of 20 cars, 6 and 6 of 22 from 2026 */
const Q3_CARS = 10;
const q2Cars = (year: number) => (year >= 2026 ? 16 : 15);

type Entry = Pick<QualifyingRow, 'position' | 'times'>;

/*
 * The cars that reached a part: those with a time in it, disqualified ones too, then by place those
 * who got there but set none, up to the cars it takes. Not by place alone: a disqualification moves
 * everyone below it up.
 */
const reached = <Row extends Entry>(
  rows: Row[],
  { session, cars }: { session: 1 | 2; cars: number }
) => {
  const timed = rows.filter(row => row.times[session] !== null);
  const untimed = rows.filter(row => row.times[session] === null && row.position !== null);
  return new Set([...timed, ...untimed.slice(0, Math.max(0, cars - timed.length))]);
};

const lastTime = ({ times }: Entry) => times.findLast(time => time !== null) ?? null;

/* What a qualifying's places and times say about each driver, for rows in order */
export const rankQualifying = <Row extends Entry>(rows: Row[], { year }: { year: number }) => {
  const bests = SESSIONS.map(session => best(rows, session));
  const inQ2 = reached(rows, { session: 1, cars: q2Cars(year) });
  const inQ3 = reached(rows, { session: 2, cars: Q3_CARS });
  const exitOf = (row: Row): QualifyingExit => {
    if (row.position === null) return 'unplaced';
    if (inQ3.has(row)) return null;
    return inQ2.has(row) ? 'Q2' : 'Q1';
  };
  const pole = rows.find(row => row.position === 1);
  const poleTime = pole ? lastTime(pole) : null;

  return rows.map(row => {
    const time = lastTime(row);
    const hasGap = row !== pole && time !== null && poleTime !== null;
    return {
      ...row,
      fastest: SESSIONS.map(
        session => row.times[session] !== null && row.times[session] === bests[session]
      ) as QualifyingRow['fastest'],
      gap: hasGap ? Math.round((time - poleTime) * 1000) / 1000 : null,
      exit: exitOf(row)
    };
  });
};

interface BuildOptions {
  results: SessionResult[];
  drivers: Driver[];
  year: number;
}

/* A qualifying session's result, in order; drivers with no place last, in OpenF1's order */
export const buildQualifying = ({ results, drivers, year }: BuildOptions): QualifyingRow[] => {
  const driversByNumber = new Map(drivers.map(driver => [driver.driverNumber, driver]));
  // Not Infinity, which leaves two with no place incomparable
  const place = ({ position }: SessionResult) => position ?? Number.MAX_SAFE_INTEGER;
  const rows = results
    .toSorted((a, b) => place(a) - place(b))
    .map(result => ({
      position: result.position,
      ...entrant(result.driverNumber, driversByNumber.get(result.driverNumber)),
      times: SESSIONS.map(session => result.qualifyingTimes?.[session] ?? null) as Times
    }));
  return rankQualifying(rows, { year });
};
