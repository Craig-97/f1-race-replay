import { DecodedTimeline, QualifyingPart, QualifyingTimeline } from '~/lib/replay';

/* A qualifying replay's own data; its pages load no other kind */
export const qualifyingOf = ({ qualifying }: DecodedTimeline): QualifyingTimeline => {
  if (!qualifying) throw new Error('Not a qualifying replay');
  return qualifying;
};

/* The part showing at `time` (seconds): each one's stretch of the replay follows the last one's */
export const partAt = ({ parts }: QualifyingTimeline, time: number) => {
  const index = parts.findIndex(part => time * 10 < part.end);
  return index === -1 ? parts.length - 1 : index;
};

/*
 * What is left on a part's clock at `time`, in whole seconds rounded up as the timing screens do.
 * It stands still under a red flag, and where it was when the part was called off.
 */
export const timeLeft = (
  { start, flag, stops, length, chequered }: QualifyingPart,
  time: number
) => {
  if (chequered && time * 10 >= flag) return 0;
  const now = Math.min(Math.max(time * 10, start), flag);
  const stopped = stops.reduce(
    (total, [from, to]) => total + Math.max(0, Math.min(now, to) - from),
    0
  );
  return Math.max(0, Math.ceil((length - (now - start - stopped)) / 10));
};

/* "Q2", or "SQ2" in sprint qualifying */
export const partName = ({ sprint }: Pick<QualifyingTimeline, 'sprint'>, index: number) =>
  `${sprint ? 'SQ' : 'Q'}${index + 1}`;

/* "8:12" */
export const formatTimeLeft = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/* "Q2 8:12": where the session is at `time`, by the clock everyone there watches */
export const clockAt = (timeline: DecodedTimeline, time: number) => {
  const qualifying = qualifyingOf(timeline);
  const part = partAt(qualifying, time);
  return {
    name: partName(qualifying, part),
    left: formatTimeLeft(timeLeft(qualifying.parts[part], time))
  };
};
