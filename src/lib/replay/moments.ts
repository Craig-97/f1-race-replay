import { DecodedTimeline } from './decode';
import { driverCodes, retirements, TOP_PLACES, topStops } from './feed';
import { TRACK_STATUS_LABELS } from './format';

/* A moment worth jumping to: "VER passes LEC for P3" */
export interface Moment {
  /* Seconds from t0 */
  time: number;
  text: string;
}

/* Jumping to a moment starts this long before it (seconds) */
const LEAD_IN = 5;

/* Moments this close (seconds) are one: a jump to the first plays through them all */
export const MOMENT_SPAN = 8;

/* "Previous" this soon (seconds) after a jump goes to the moment before, not to the same one */
const GRACE = 2;

/* Where playback starts for a moment */
export const momentStart = ({ time }: Moment) => Math.max(time - LEAD_IN, 0);

/*
 * The race's key moments, oldest first: passes into the top three, retirements, stops by a car in
 * the top three, and the start of each Safety Car, VSC and red flag. Those close together are one.
 */
export const keyMoments = (timeline: DecodedTimeline): Moment[] => {
  const code = driverCodes(timeline);

  const all: Moment[] = [
    ...timeline.overtakes
      .filter(({ position }) => position <= TOP_PLACES)
      .map(({ time, driver, overtaken, position }) => ({
        time,
        text: `${code(driver)} passes ${code(overtaken)} for P${position}`
      })),
    ...retirements(timeline).map(({ time, driver }) => ({
      time,
      text: `${code(driver)} is out of the race`
    })),
    ...topStops(timeline),
    ...timeline.trackStatus.map(({ from, kind }) => ({
      time: from,
      text: TRACK_STATUS_LABELS[kind]
    }))
  ];

  return joinMoments(all);
};

/* Oldest first, those close together as one */
export const joinMoments = (all: Moment[]): Moment[] => {
  const moments: Moment[] = [];
  for (const moment of all.toSorted((a, b) => a.time - b.time)) {
    const last = moments.at(-1);
    if (last && moment.time - last.time <= MOMENT_SPAN) last.text += `, ${moment.text}`;
    else moments.push({ ...moment });
  }
  return moments;
};

/* The moment to jump to from `time`: the next one, or the one before; undefined for none */
export const momentFrom = (
  moments: Moment[],
  { time, direction }: { time: number; direction: 1 | -1 }
) =>
  direction === 1
    ? moments.find(moment => momentStart(moment) > time)
    : moments.findLast(moment => momentStart(moment) < time - GRACE);
