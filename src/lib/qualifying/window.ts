import { MissingDataError } from '~/lib/errors';
import { Lap } from '~/lib/replay/inputs';
import { timedLaps } from './bestTimes';
import { RawPart } from './parts';
import { Stretch } from './replayTime';

/* Each part starts this long before the pit exit opens, and ends this long after the last lap */
const LEAD_IN_MS = 5000;
const TAIL_MS = 8000;
/* Race control's times are to the second, so a lap can seem to begin just after the flag */
const FLAG_SLACK_MS = 1000;
/* A lap this much slower than the part's best isn't a try at a time, but a lap back to the pits */
const SLOW_LAP = 1.3;

/* Epoch ms */
export interface QualifyingWindow {
  t0: number;
  end: number;
  /* What is played of each part, whole seconds from `t0` */
  stretches: Stretch[];
  /* When each part's last lap was over */
  settled: number[];
}

/* The last lap begun before the flag that someone set a time on ends the part */
const settledAt = ({ start, flag, chequered }: RawPart, laps: ReturnType<typeof timedLaps>) => {
  if (!chequered) return flag;
  const own = laps.filter(
    ({ startTime, end }) => startTime >= start && startTime <= flag + FLAG_SLACK_MS && end > start
  );
  const quickest = Math.min(...own.map(({ ms }) => ms));
  return Math.max(flag, ...own.filter(({ ms }) => ms <= quickest * SLOW_LAP).map(({ end }) => end));
};

/*
 * What a qualifying replay plays: each part from just before it starts until its last lap is over,
 * without the breaks. Throws MissingDataError without parts or timed laps.
 */
export const qualifyingWindow = (parts: RawPart[], laps: Lap[]): QualifyingWindow => {
  if (parts.length === 0) throw new MissingDataError('race control has no start of qualifying');
  const timed = timedLaps(laps);
  if (timed.length === 0) throw new MissingDataError('no timed laps');

  const t0 = parts[0].start - LEAD_IN_MS;
  const second = (time: number) => t0 + Math.floor((time - t0) / 1000) * 1000;
  const settled = parts.map(part => settledAt(part, timed));
  const stretches = parts.map(({ start }, index) => ({
    from: second(start - LEAD_IN_MS),
    to: second(
      Math.min(settled[index] + TAIL_MS, (parts[index + 1]?.start ?? Infinity) - LEAD_IN_MS)
    )
  }));
  return { t0, end: stretches.at(-1)!.to, stretches, settled };
};
