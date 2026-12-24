import { Lap, Stint } from '~/lib/openf1';
import { lapStarts, replayStints } from '~/lib/replay';
import { ClassificationRow, LapHistory, LapStint } from '~/lib/season';

/*
 * When the race started: the earliest lap-1 start, as after a red flag OpenF1 can move a car's own to
 * the restart. Where it moved every car's (Japan 2024) or has none, the earliest lap 2 less lap 1's
 * time.
 */
const raceStart = (laps: Lap[]) => {
  const earliest = (lapNumber: number) =>
    Math.min(...laps.flatMap(lap => (lap.lapNumber === lapNumber ? (lap.startTime ?? []) : [])));
  const first = earliest(1);
  if (first < earliest(2)) return first;
  const firstTimes = new Map(
    laps.filter(lap => lap.lapNumber === 1).map(lap => [lap.driverNumber, lap.duration])
  );
  const worked = laps.flatMap(({ lapNumber, driverNumber, startTime }) => {
    const time = firstTimes.get(driverNumber);
    return lapNumber === 2 && startTime !== null && time != null ? [startTime - time * 1000] : [];
  });
  const start = Math.min(first, ...worked);
  return Number.isFinite(start) ? start : null;
};

/* The laps a car completed: OpenF1 gives none for one disqualified after the flag, so its own say */
const completedLaps = ({ laps, status }: ClassificationRow, own: Lap[]) => {
  if (laps > 0 || status !== 'dsq') return laps;
  return Math.max(0, ...own.filter(lap => lap.duration !== null).map(lap => lap.lapNumber));
};

/*
 * Stints with no laps left out, and none running into the next: tyres changed on the grid or under
 * a red flag leave some of -1 laps or that overlap (Monaco and Australia 2025)
 */
const tidyStints = (stints: LapStint[]) => {
  const tidy: LapStint[] = [];
  let next = Infinity;
  for (const stint of stints.toReversed()) {
    const lastLap = Math.min(stint.lastLap, next - 1);
    if (lastLap < stint.firstLap) continue;
    tidy.unshift({ ...stint, lastLap });
    next = stint.firstLap;
  }
  return tidy;
};

/*
 * A race lap by lap for the lap chart, tyres and comparison, in finishing order.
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
  const totalLaps = Math.max(0, ...classification.map(row => row.laps));
  const startedAt = raceStart(laps);
  if (startedAt === null || totalLaps === 0) return null;
  const lapsByDriver = Map.groupBy(laps, lap => lap.driverNumber);
  const stintsByDriver = Map.groupBy(replayStints(stints, totalLaps), ([driver]) => driver);

  const drivers = classification.flatMap(row => {
    const { driverNumber } = row;
    const own = lapsByDriver.get(driverNumber) ?? [];
    const completed = Math.min(totalLaps, completedLaps(row, own));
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
        stints: tidyStints(
          (stintsByDriver.get(driverNumber) ?? [])
            .filter(([, firstLap]) => firstLap <= ends.length)
            .map(([, firstLap, lastLap, compound]) => ({
              firstLap,
              lastLap: Math.min(lastLap, ends.length),
              compound
            }))
        )
      }
    ];
  });
  return { startedAt, totalLaps, drivers };
};
