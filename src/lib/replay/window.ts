import { MissingDataError } from '~/lib/errors';
import { Lap, PositionChange, RaceControlMessage } from './inputs';
import { isTrackFlag } from './trackStatus';

/* The replay starts this long before lights out and ends this long after the last finisher */
const LEAD_IN_MS = 10_000;
const TAIL_MS = 10_000;

/* Epoch ms */
export interface ReplayWindow {
  t0: number;
  lightsOut: number;
  end: number;
}

/*
 * When a race red-flagged on lap 1 really started, if OpenF1 dates every lap 1 from the restart
 * (2024 Japan and Monaco, 28 and 41 minutes in): the last "SESSION STARTED" before a red flag that
 * came before those lap starts. Without it the replay skips the start and counts every car a lap
 * behind. Neither a red flag before the race starts (2025 Belgium) nor a session that starts long
 * before the race (2026 Mexico City) is one alone.
 */
const startBeforeRedFlag = (raceControl: RaceControlMessage[], lapOneStart: number) => {
  const before = raceControl.filter(message => message.time < lapOneStart);
  const starts = before.filter(
    message =>
      message.category === 'SessionStatus' && message.message.toUpperCase() === 'SESSION STARTED'
  );
  const reds = before.filter(message => isTrackFlag(message, ['RED']));
  const started = starts.filter(start => reds.some(red => red.time > start.time));
  return started.length > 0 ? Math.max(...started.map(start => start.time)) : undefined;
};

/*
 * Step 1: lights out is the earliest lap-1 start (or the start before a lap-1 red flag, see
 * `startBeforeRedFlag`; or, when OpenF1 has no lap-1 start, the first position change after the
 * session's start); the end is the last lap anyone finishes, plus 10 s. Throws
 * MissingDataError when there's no lap or position data to find lights out, or no timed lap.
 */
export const replayWindow = ({
  laps,
  positions,
  raceControl,
  sessionStart
}: {
  laps: Lap[];
  /* Only read when no lap 1 has a start */
  positions: PositionChange[];
  raceControl: RaceControlMessage[];
  sessionStart: number;
}): ReplayWindow => {
  const lapOneStarts = laps
    .filter(lap => lap.lapNumber === 1 && lap.startTime !== null)
    .map(lap => lap.startTime!);
  const lapOneStart = Math.min(...lapOneStarts);
  const lightsOut =
    lapOneStarts.length > 0
      ? (startBeforeRedFlag(raceControl, lapOneStart) ?? lapOneStart)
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
