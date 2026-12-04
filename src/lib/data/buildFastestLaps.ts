import { Lap, Stint } from '~/lib/openf1';
import { ClassificationRow, FastestLapRow } from '~/lib/season';

type TimedLap = Lap & { duration: number };

const isTimed = (lap: Lap): lap is TimedLap => lap.duration !== null;

const SECTORS = [0, 1, 2] as const;

// Lap times are to the millisecond; subtraction leaves float noise (0.41200000000000614)
const toMillis = (seconds: number) => Math.round(seconds * 1000) / 1000;

/* Quicker first; on equal times, whoever set it first */
const byTime = (a: TimedLap, b: TimedLap) =>
  a.duration - b.duration ||
  (a.startTime ?? Infinity) - (b.startTime ?? Infinity) ||
  a.lapNumber - b.lapNumber;

/* Each driver's quickest timed lap (pit out-laps count) */
const quickestLaps = (laps: Lap[]) => {
  const quickest = new Map<number, TimedLap>();
  for (const lap of laps.filter(isTimed)) {
    const best = quickest.get(lap.driverNumber);
    if (!best || byTime(lap, best) < 0) quickest.set(lap.driverNumber, lap);
  }
  return quickest;
};

/* The compound and age of the tyre on the lap: from the first stint covering it */
const tyreOn = (stints: Stint[], lapNumber: number) => {
  const stint = stints
    .toSorted((a, b) => a.stintNumber - b.stintNumber)
    .find(
      ({ lapStart, lapEnd }) =>
        lapStart !== null && lapStart <= lapNumber && lapNumber <= (lapEnd ?? Infinity)
    );
  if (!stint) return { compound: null, tyreAge: null };
  const tyreAge =
    stint.tyreAgeAtStart === null ? null : stint.tyreAgeAtStart + lapNumber - stint.lapStart!;
  return { compound: stint.compound, tyreAge };
};

const untimedRow = (driver: ClassificationRow): FastestLapRow => ({
  rank: null,
  driverNumber: driver.driverNumber,
  code: driver.code,
  name: driver.name,
  surname: driver.surname,
  teamColour: driver.teamColour,
  lapNumber: null,
  time: null,
  gap: null,
  sectors: [null, null, null],
  compound: null,
  tyreAge: null,
  isFastestLap: false,
  fastestSectors: [false, false, false]
});

/*
 * Every classified driver's quickest lap, ranked by lap time (ties to whoever set it first), with
 * the gap to the fastest, the tyre on that lap and the purple flags. Drivers with no timed lap
 * come last, in classification order.
 */
export const buildFastestLaps = ({
  laps,
  stints,
  classification
}: {
  laps: Lap[];
  stints: Stint[];
  classification: ClassificationRow[];
}): FastestLapRow[] => {
  const quickest = quickestLaps(laps);
  const timed = classification
    .flatMap(driver => {
      const lap = quickest.get(driver.driverNumber);
      return lap ? [{ driver, lap }] : [];
    })
    .toSorted((a, b) => byTime(a.lap, b.lap));

  const fastestTime = timed[0]?.lap.duration;
  const fastestSectors = SECTORS.map(index =>
    Math.min(...timed.map(({ lap }) => lap.sectors[index] ?? Infinity))
  );

  const timedRows = timed.map(({ driver, lap }, index): FastestLapRow => ({
    ...untimedRow(driver),
    ...tyreOn(
      stints.filter(stint => stint.driverNumber === driver.driverNumber),
      lap.lapNumber
    ),
    rank: index + 1,
    lapNumber: lap.lapNumber,
    time: lap.duration,
    gap: index === 0 ? null : toMillis(lap.duration - fastestTime!),
    sectors: lap.sectors,
    isFastestLap: index === 0,
    fastestSectors: [
      lap.sectors[0] === fastestSectors[0],
      lap.sectors[1] === fastestSectors[1],
      lap.sectors[2] === fastestSectors[2]
    ]
  }));
  const untimedRows = classification
    .filter(driver => !quickest.has(driver.driverNumber))
    .map(untimedRow);

  return [...timedRows, ...untimedRows];
};
