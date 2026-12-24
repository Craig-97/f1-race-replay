import { Driver, SessionResult } from '~/lib/openf1';
import { PracticeRow } from '~/lib/season';
import { entrant } from './entrant';

/* A practice session's result, quickest first; drivers without a time last */
export const buildPractice = ({
  results,
  drivers
}: {
  results: SessionResult[];
  drivers: Driver[];
}): PracticeRow[] => {
  const driversByNumber = new Map(drivers.map(driver => [driver.driverNumber, driver]));
  // Not Infinity, which leaves two with no time incomparable
  const last = Number.MAX_SAFE_INTEGER;
  const quickest = Math.min(...results.map(result => result.duration ?? Infinity));
  return results
    .toSorted(
      (a, b) =>
        (a.duration ?? last) - (b.duration ?? last) || (a.position ?? last) - (b.position ?? last)
    )
    .map(({ driverNumber, position, duration, laps }) => ({
      position,
      ...entrant(driverNumber, driversByNumber.get(driverNumber)),
      time: duration,
      gap:
        duration === null || duration === quickest
          ? null
          : Math.round((duration - quickest) * 1000) / 1000,
      laps
    }));
};
