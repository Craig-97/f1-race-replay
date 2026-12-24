import { RaceControlMessage } from '~/lib/replay/inputs';
import { isTrackFlag } from '~/lib/replay/trackStatus';

/* A part of a qualifying session as it was run (epoch ms) */
export interface RawPart {
  start: number;
  /* While its clock ran: more than once when a red flag stopped it */
  runs: { from: number; to: number }[];
  /* When time ran out, or the part was called off */
  flag: number;
  chequered: boolean;
  /* What its clock started from (ms) */
  length: number;
}

const MINUTE_MS = 60_000;
const SPRINT_LENGTHS = [12, 10, 8];
const LENGTHS = [18, 15, 12];
/* Q3 is a minute longer from 2026 */
const LENGTHS_2026 = [18, 15, 13];

const lengthsOf = ({ sprint, year }: { sprint: boolean; year: number }) => {
  if (sprint) return SPRINT_LENGTHS;
  return year >= 2026 ? LENGTHS_2026 : LENGTHS;
};

const NOT_RESUMED = /WILL NOT BE RESUMED/;

type Mark = 'start' | 'stop' | 'end' | 'chequered';

/* What a message does to the session's clock; null for all the others */
const markOf = (message: RaceControlMessage): Mark | null => {
  const text = message.message.toUpperCase();
  if (message.category === 'SessionStatus') {
    if (text === 'SESSION STARTED') return 'start';
    if (text === 'SESSION ABORTED') return 'stop';
    return text === 'SESSION FINISHED' ? 'end' : null;
  }
  if (isTrackFlag(message, ['CHEQUERED'])) return 'chequered';
  if (isTrackFlag(message, ['RED'])) return 'stop';
  return NOT_RESUMED.test(text) ? 'end' : null;
};

// Race control's times are to the second, and so are its restarts
const NEARLY_MS = 5000;

const clockLength = ({ ran, full, ranOut }: { ran: number; full: number; ranOut: boolean }) => {
  if (ranOut) return Math.abs(ran - full) <= NEARLY_MS ? full : ran;
  return Math.max(ran, full);
};

/*
 * Q1, Q2 and Q3 from race control, whatever time the session was meant to start. A start after a
 * red flag carries on the same part; a part is over at the chequered flag, or when race control
 * says that it won't be resumed. The clock's length is the usual one, unless it ran out after
 * another (a part cut short).
 */
export const qualifyingParts = (
  raceControl: RaceControlMessage[],
  options: { sprint: boolean; year: number }
): RawPart[] => {
  const parts: RawPart[] = [];
  let open: Omit<RawPart, 'flag' | 'length'> | null = null;
  let runningFrom: number | null = null;

  const stopClock = (time: number) => {
    if (runningFrom !== null) open?.runs.push({ from: runningFrom, to: time });
    runningFrom = null;
  };

  for (const message of raceControl.toSorted((a, b) => a.time - b.time)) {
    const mark = markOf(message);
    const { time } = message;
    if (mark === 'start') {
      open ??= { start: time, runs: [], chequered: false };
      runningFrom ??= time;
    } else if (mark === 'stop') {
      stopClock(time);
    } else if (mark !== null && open !== null) {
      const ranOut = runningFrom !== null;
      stopClock(time);
      const ran = open.runs.reduce((total, run) => total + run.to - run.from, 0);
      const full = (lengthsOf(options)[parts.length] ?? 0) * MINUTE_MS;
      parts.push({
        ...open,
        chequered: ranOut,
        flag: time,
        length: clockLength({ ran, full, ranOut })
      });
      open = null;
    }
  }
  return parts;
};
