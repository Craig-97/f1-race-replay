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
 * Which part a driver went out in: by place, so one who reached Q2 but set no time in it went out
 * in Q2, but never before a part they set a time in (the places move up when others lose theirs)
 */
const exitOf = ({ position, times }: Entry, { year }: { year: number }): QualifyingExit => {
  if (position === null) return 'unplaced';
  if (position <= Q3_CARS || times[2] !== null) return null;
  return position <= q2Cars(year) || times[1] !== null ? 'Q2' : 'Q1';
};

const lastTime = ({ times }: Entry) => times.findLast(time => time !== null) ?? null;

/* What a qualifying's places and times say about each driver, for rows in order */
export const rankQualifying = <Row extends Entry>(rows: Row[], { year }: { year: number }) => {
  const bests = SESSIONS.map(session => best(rows, session));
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
      exit: exitOf(row, { year })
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
