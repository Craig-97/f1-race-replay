import { Lap, Stint } from '~/lib/openf1';
import { lapStarts, replayStints } from '~/lib/replay';
import { ClassificationRow, LapHistory } from '~/lib/season';

/*
 * A race lap by lap for the lap chart, tyres and comparison, in finishing order. The race starts
 * at the earliest lap-1 start: after a red flag OpenF1 can move a car's own to the restart.
 * Null when OpenF1 has no lap 1 yet.
 */
export const buildLapHistory = ({
  laps,
  stints,
  classification
}: {
  laps: Lap[];
  stints: Stint[];
  classification: ClassificationRow[];
}): LapHistory | null => {
  const firstLaps = laps.filter(lap => lap.lapNumber === 1 && lap.startTime !== null);
  const totalLaps = Math.max(0, ...classification.map(row => row.laps));
  if (firstLaps.length === 0 || totalLaps === 0) return null;
  const startedAt = Math.min(...firstLaps.map(lap => lap.startTime!));
  const lapsByDriver = Map.groupBy(laps, lap => lap.driverNumber);
  const stintsByDriver = Map.groupBy(replayStints(stints, totalLaps), ([driver]) => driver);

  const drivers = classification.flatMap(({ driverNumber, laps: completed }) => {
    const own = lapsByDriver.get(driverNumber) ?? [];
    const byNumber = new Map(own.map(lap => [lap.lapNumber, lap]));
    const starts = lapStarts(own, { lightsOut: startedAt, totalLaps: totalLaps + 1 });
    const ends: number[] = [];
    // Up to the last lap they completed that has an end: the next lap's start, or its own time
    for (let number = 1; number <= Math.min(completed, starts.length); number++) {
      const duration = byNumber.get(number)?.duration;
      const end =
        starts[number] ?? (duration == null ? null : starts[number - 1] + duration * 1000);
      if (end === null) break;
      ends.push(Math.round(end - startedAt));
    }
    if (ends.length === 0) return [];
    return [
      {
        driverNumber,
        ends,
        times: ends.map((_, index) => {
          const duration = byNumber.get(index + 1)?.duration;
          return duration == null ? null : Math.round(duration * 1000);
        }),
        // OpenF1 can leave the last stint running past a retired car's last lap
        stints: (stintsByDriver.get(driverNumber) ?? [])
          .filter(([, firstLap]) => firstLap <= ends.length)
          .map(([, firstLap, lastLap, compound]) => ({
            firstLap,
            lastLap: Math.min(lastLap, ends.length),
            compound
          }))
      }
    ];
  });
  return { startedAt, totalLaps, drivers };
};
