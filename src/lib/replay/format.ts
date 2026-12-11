import { TrackStatus } from './status';
import { Gap } from './tower';

/* "+1.2", "+1 Lap", "+2 Laps"; empty while unknown */
export const formatGap = (gap: Gap) => {
  if (gap === null) return '';
  if ('laps' in gap) return `+${gap.laps} ${gap.laps === 1 ? 'Lap' : 'Laps'}`;
  return `+${gap.seconds.toFixed(1)}`;
};

const twoDigits = (value: number) => String(value).padStart(2, '0');

/*
 * The race clock from whole seconds since lights out, in words and figures: "" and "0:41:07",
 * or before the start "Lights out in " and "0:08". `short` is the figures alone, with a minus
 * sign before the start: "0:41:07", "−0:08".
 */
export const raceClockParts = (seconds: number) => {
  if (seconds < 0) {
    const left = -seconds;
    const figures = `${Math.floor(left / 60)}:${twoDigits(left % 60)}`;
    return { words: 'Lights out in ', figures, short: `−${figures}` };
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const figures = `${hours}:${twoDigits(minutes)}:${twoDigits(seconds % 60)}`;
  return { words: '', figures, short: figures };
};

/* The race clock as one string: "0:41:07", "Lights out in 0:08" */
export const formatRaceClock = (seconds: number) => {
  const { words, figures } = raceClockParts(seconds);
  return words + figures;
};

/* Whole degrees Celsius with the degree sign: 21.6 → "22°" (the chip adds no unit) */
export const formatTemperature = (celsius: number) => `${Math.round(celsius) + 0}°`;

/* Wind speed in m/s to one decimal: 1.44 → "1.4" */
export const formatWind = (metresPerSecond: number) => metresPerSecond.toFixed(1);

/* The track status chip's words */
export const TRACK_STATUS_LABELS: Record<TrackStatus, string> = {
  green: 'Green',
  sc: 'Safety Car',
  vsc: 'Virtual Safety Car',
  red: 'Red flag',
  chequered: 'Chequered flag'
};
