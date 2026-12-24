import { Driver, SessionResult, StartingGridPlace } from '~/lib/openf1';
import { resultStatus } from '~/lib/replay';
import { ClassificationRow } from '~/lib/season';
import { entrant } from './entrant';

/* A race's classification in finishing order; unclassified cars last, in OpenF1's order */
export const buildClassification = ({
  results,
  drivers,
  grid
}: {
  results: SessionResult[];
  drivers: Driver[];
  /* Empty when there is none */
  grid: StartingGridPlace[];
}): ClassificationRow[] => {
  const driversByNumber = new Map(drivers.map(driver => [driver.driverNumber, driver]));
  const gridByNumber = new Map(grid.map(place => [place.driverNumber, place.position]));
  return results
    .toSorted((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity))
    .map(result => {
      const driver = driversByNumber.get(result.driverNumber);
      const status = resultStatus(result);
      const isWinner = result.position === 1;
      return {
        position: result.position,
        ...entrant(result.driverNumber, driver),
        laps: result.laps,
        points: result.points,
        status,
        duration: isWinner ? result.duration : null,
        gapToLeader: isWinner || status !== 'finished' ? null : result.gapToLeader,
        grid: gridByNumber.get(result.driverNumber) ?? null,
        photo: driver?.photo ?? null
      };
    });
};
