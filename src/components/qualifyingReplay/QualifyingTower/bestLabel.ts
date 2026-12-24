import { TowerRow } from '~/lib/replay';
import { formatLapGap, formatLapTime } from '~/lib/season/resultTime';
import { GapMode } from '~/state/replay';

/*
 * A row's figure: the best time, or the gap to the fastest. The fastest car, and one knocked out
 * in an earlier part, show their time either way.
 */
export const bestLabel = ({ best, gap, position }: TowerRow, mode: GapMode) => {
  if (best == null) return { text: '–', tag: false, spoken: 'No time' };
  const hasGap = gap !== null && 'seconds' in gap && position > 1;
  if (mode === 'time' || !hasGap) return { text: formatLapTime(best / 1000), tag: false };
  return { text: formatLapGap(gap.seconds), tag: false };
};
