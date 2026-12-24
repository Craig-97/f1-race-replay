import { ClassificationRow, LapHistory, LapStint } from './types';

export interface TyreHistoryRow {
  row: ClassificationRow;
  /* Empty for a car that did no laps, or whose tyres OpenF1 lacks */
  stints: (LapStint & { laps: number })[];
}

/* Every car's stints in finishing order, for the Tyres tab */
export const buildTyreHistory = ({
  laps,
  classification
}: {
  laps: LapHistory;
  classification: ClassificationRow[];
}): TyreHistoryRow[] => {
  const historyOf = new Map(laps.drivers.map(driver => [driver.driverNumber, driver]));
  return classification.map(row => ({
    row,
    stints: (historyOf.get(row.driverNumber)?.stints ?? []).map(stint => ({
      ...stint,
      laps: stint.lastLap - stint.firstLap + 1
    }))
  }));
};
