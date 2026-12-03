import { Gap } from './tower';

/* "+1.2", "+1 Lap", "+2 Laps"; empty while unknown */
export const formatGap = (gap: Gap) => {
  if (gap === null) return '';
  if ('laps' in gap) return `+${gap.laps} ${gap.laps === 1 ? 'Lap' : 'Laps'}`;
  return `+${gap.seconds.toFixed(1)}`;
};
