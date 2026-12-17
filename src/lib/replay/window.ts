import { MissingDataError } from '~/lib/errors';
import { Lap, PositionChange } from './inputs';

/* The replay starts this long before lights out and ends this long after the last finisher */
export const LEAD_IN_MS = 10_000;
const TAIL_MS = 10_000;

/* Epoch ms */
export interface ReplayWindow {
  t0: number;
  lightsOut: number;
  end: number;
}

/*
 * Step 1: lights out is the earliest lap-1 start (or, when OpenF1 has none, the first position
 * change after the session's start); the end is the last lap anyone finishes, plus 10 s. Throws
 * MissingDataError when there's no lap or position data to find lights out, or no timed lap.
 */
export const replayWindow = ({
  laps,
  positions,
  sessionStart
}: {
  laps: Lap[];
  positions: PositionChange[];
  sessionStart: number;
}): ReplayWindow => {
  const lapOneStarts = laps
    .filter(lap => lap.lapNumber === 1 && lap.startTime !== null)
    .map(lap => lap.startTime!);
  const lightsOut =
    lapOneStarts.length > 0
      ? Math.min(...lapOneStarts)
      : positions
          .filter(change => change.time > sessionStart)
          .reduce((first, change) => Math.min(first, change.time), Infinity);
  if (!Number.isFinite(lightsOut)) {
    throw new MissingDataError('no lap or position data to find lights out');
  }

  const lapEnds = laps
    .filter(lap => lap.startTime !== null && lap.duration !== null)
    .map(lap => lap.startTime! + lap.duration! * 1000);
  if (lapEnds.length === 0) throw new MissingDataError('no timed laps');

  return {
    t0: lightsOut - LEAD_IN_MS,
    lightsOut,
    end: Math.max(...lapEnds) + TAIL_MS
  };
};
