import { Driver, SessionResult } from '~/lib/openf1';
import { PracticeRow } from '~/lib/season';
import { entrant } from './entrant';

/*
 * A practice session's result, in its order; drivers without a time last. For some who set none,
 * OpenF1 repeats the leader's time (2025 Canada, Practice 2: Stroll, 19th): a time quicker than
 * that of a driver placed above isn't real, so it's left out.
 */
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
  const ordered = results.toSorted(
    (a, b) =>
      (a.position ?? last) - (b.position ?? last) || (a.duration ?? last) - (b.duration ?? last)
  );
  const quickest = ordered[0]?.duration ?? null;
  // The slowest time so far, going down the order
  let slowest = 0;
  const timed = ordered.map(result => {
    const isReal = result.duration !== null && result.duration >= slowest;
    if (isReal) slowest = result.duration!;
    return { ...result, duration: isReal ? result.duration : null };
  });
  return [
    ...timed.filter(({ duration }) => duration !== null),
    ...timed.filter(({ duration }) => duration === null)
  ].map(({ driverNumber, position, duration, laps }, index) => ({
    position,
    ...entrant(driverNumber, driversByNumber.get(driverNumber)),
    time: duration,
    gap:
      index === 0 || duration === null || quickest === null
        ? null
        : Math.round((duration - quickest) * 1000) / 1000,
    laps
  }));
};
