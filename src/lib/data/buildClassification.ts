import { Driver, SessionResult } from '~/lib/openf1';
import { resultStatus } from '~/lib/replay';
import { ClassificationRow, driverName, driverSurname, FALLBACK_TEAM_COLOUR } from '~/lib/season';

/* A race's classification in finishing order; unclassified cars last, in OpenF1's order */
export const buildClassification = ({
  results,
  drivers
}: {
  results: SessionResult[];
  drivers: Driver[];
}): ClassificationRow[] => {
  const driversByNumber = new Map(drivers.map(driver => [driver.driverNumber, driver]));
  return results
    .toSorted((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity))
    .map(result => {
      const driver = driversByNumber.get(result.driverNumber);
      const status = resultStatus(result);
      const isWinner = result.position === 1;
      const name = driver ? driverName(driver.fullName) : `Car ${result.driverNumber}`;
      return {
        position: result.position,
        driverNumber: result.driverNumber,
        code: driver?.code ?? String(result.driverNumber),
        name,
        surname: driver ? driverSurname(driver) : name,
        team: driver?.teamName ?? '',
        teamColour: driver?.teamColour ?? FALLBACK_TEAM_COLOUR,
        laps: result.laps,
        points: result.points,
        status,
        duration: isWinner ? result.duration : null,
        gapToLeader: isWinner || status !== 'finished' ? null : result.gapToLeader
      };
    });
};
