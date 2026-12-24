import { Driver } from '~/lib/openf1';
import { driverName, driverSurname, FALLBACK_TEAM_COLOUR } from '~/lib/season';

/* How a session's result names a car: "Car 12" when OpenF1 doesn't list its driver */
export const entrant = (driverNumber: number, driver: Driver | undefined) => {
  const name = driver ? driverName(driver.fullName) : `Car ${driverNumber}`;
  return {
    driverNumber,
    code: driver?.code ?? String(driverNumber),
    name,
    surname: driver ? driverSurname(driver) : name,
    team: driver?.teamName ?? '',
    teamColour: driver?.teamColour ?? FALLBACK_TEAM_COLOUR
  };
};
