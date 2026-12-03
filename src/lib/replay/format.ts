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
 * or before the start "Lights out in " and "0:08"
 */
export const raceClockParts = (seconds: number) => {
  if (seconds < 0) {
    const left = -seconds;
    return { words: 'Lights out in ', figures: `${Math.floor(left / 60)}:${twoDigits(left % 60)}` };
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return { words: '', figures: `${hours}:${twoDigits(minutes)}:${twoDigits(seconds % 60)}` };
};

/* The race clock as one string: "0:41:07", "Lights out in 0:08" */
export const formatRaceClock = (seconds: number) => {
  const { words, figures } = raceClockParts(seconds);
  return words + figures;
};

/* The track status chip's words */
export const TRACK_STATUS_LABELS: Record<TrackStatus, string> = {
  green: 'Green',
  sc: 'Safety Car',
  vsc: 'Virtual Safety Car',
  red: 'Red flag',
  chequered: 'Chequered flag'
};
