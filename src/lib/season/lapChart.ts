import { secondInTeam } from './teammates';
import { ClassificationRow, LapHistory } from './types';

export interface LapChartDriver {
  driverNumber: number;
  code: string;
  name: string;
  teamColour: string;
  dashed: boolean;
  /* The place on the grid, then at the end of each lap; null once they've stopped */
  places: (number | null)[];
  /* Where they started and finished; null when unknown */
  grid: number | null;
  finish: number | null;
  status: ClassificationRow['status'];
}

/*
 * Everyone's place at the end of every lap, from the grid (step 0) to the flag. A car that finished
 * laps down keeps its line to the end, ranked behind those who've done more laps; one that retired
 * stops at its last lap. Cars with no grid place (a pit-lane start) go behind the others; with
 * no grid at all, the lines start from lap 1.
 */
export const buildLapChart = ({
  laps,
  classification
}: {
  laps: LapHistory;
  classification: ClassificationRow[];
}): LapChartDriver[] => {
  const historyOf = new Map(laps.drivers.map(driver => [driver.driverNumber, driver]));
  const cars = classification.flatMap(row => {
    const ends = historyOf.get(row.driverNumber)?.ends ?? [];
    // One that went out on lap 1 has its place on the grid alone
    return ends.length > 0 || row.status === 'dnf' ? [{ row, ends }] : [];
  });
  const dashed = secondInTeam(
    cars
      .map(({ row }) => ({ id: row.driverNumber, team: row.team }))
      .toSorted((a, b) => a.id - b.id)
  );
  const places = new Map(cars.map(({ row }) => [row.driverNumber, [] as (number | null)[]]));
  const record = (order: typeof cars) => {
    for (const { row } of cars) {
      const place = order.findIndex(car => car.row === row);
      places.get(row.driverNumber)!.push(place < 0 ? null : place + 1);
    }
  };

  // The grid as it was, with a gap for a car that never completed a lap
  const lastSlot = Math.max(0, ...classification.map(row => row.grid ?? 0));
  const firstEnd = ({ ends }: (typeof cars)[number]) => ends[0] ?? Number.MAX_SAFE_INTEGER;
  const slotless = cars
    .filter(({ row }) => row.grid === null)
    .toSorted((a, b) => firstEnd(a) - firstEnd(b));
  for (const car of cars) {
    const place = car.row.grid ?? lastSlot + 1 + slotless.indexOf(car);
    places.get(car.row.driverNumber)!.push(lastSlot === 0 ? null : place);
  }
  for (let lap = 1; lap <= laps.totalLaps; lap++) {
    const done = ({ ends }: (typeof cars)[number]) => Math.min(ends.length, lap);
    record(
      cars
        .filter(car => car.ends.length >= lap || car.row.status === 'finished')
        .toSorted((a, b) => done(b) - done(a) || a.ends[done(a) - 1] - b.ends[done(b) - 1])
    );
  }

  return cars.map(({ row }) => ({
    driverNumber: row.driverNumber,
    code: row.code,
    name: row.name,
    teamColour: row.teamColour,
    dashed: dashed.has(row.driverNumber),
    places: places.get(row.driverNumber)!,
    grid: row.grid,
    finish: row.position,
    status: row.status
  }));
};
