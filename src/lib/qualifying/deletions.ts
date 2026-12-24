import { Lap, RaceControlMessage } from '~/lib/replay/inputs';

const DELETED =
  /^CAR (\d+) \([A-Z]{3}\) (?:TIME (?:(\d+):)?(\d+\.\d+)|LAP) DELETED\b(?:.*\bLAP (\d+)\b)?/;
const REINSTATED = /^CAR (\d+) \([A-Z]{3}\) (?:.*\bLAP (\d+)\b)?.*\bREINSTATED\b/;

export interface LapDeletion {
  /* Epoch ms */
  time: number;
  driver: number;
  lap: number;
}

const endOf = ({ startTime, duration }: Lap) =>
  startTime !== null && duration !== null ? startTime + duration * 1000 : null;

const toMs = (seconds: number) => Math.round(seconds * 1000);

/*
 * The laps race control deleted and when, without those it gave back later. A message names the
 * lap by its time, its number or neither; then it is the last one the driver had finished.
 */
export const lapDeletions = (raceControl: RaceControlMessage[], laps: Lap[]): LapDeletion[] => {
  const byDriver = Map.groupBy(laps, lap => lap.driverNumber);
  const deletions: LapDeletion[] = [];

  for (const { time, message } of raceControl.toSorted((a, b) => a.time - b.time)) {
    const text = message.toUpperCase();
    const back = REINSTATED.exec(text);
    if (back) {
      const index = deletions.findLastIndex(
        ({ driver, lap }) => driver === Number(back[1]) && (!back[2] || lap === Number(back[2]))
      );
      if (index !== -1) deletions.splice(index, 1);
      continue;
    }
    const match = DELETED.exec(text);
    if (!match) continue;
    const [, number, minutes = '0', seconds, lapNumber] = match;
    const driver = Number(number);
    const own = byDriver.get(driver) ?? [];
    const named = own.find(({ lapNumber: n }) => n === Number(lapNumber));
    const deletedTime = seconds ? toMs(Number(minutes) * 60 + Number(seconds)) : null;
    const timed =
      deletedTime === null
        ? undefined
        : own.find(({ duration }) => duration !== null && toMs(duration) === deletedTime);
    const finished = own.findLast(lap => (endOf(lap) ?? Infinity) <= time);
    const lap = timed ?? named ?? finished;
    if (lap) deletions.push({ time, driver, lap: lap.lapNumber });
  }
  return deletions;
};
