import { formatGap, TowerRow } from '~/lib/replay';
import { GapMode } from '~/state/replay';

const STATUS_TAGS = { pit: 'PIT', out: 'OUT', dsq: 'DSQ' } as const;

/*
 * The row's timing column: PIT / OUT / DSQ; the leader's "Leader" (interval mode) or lap
 * (leader mode); otherwise the interval or the gap
 */
export const gapLabel = (row: TowerRow, { mode, lap }: { mode: GapMode; lap: number }) => {
  if (row.status !== 'running') return { text: STATUS_TAGS[row.status], tag: true };
  if (row.position === 1)
    return { text: mode === 'interval' ? 'Leader' : `Lap ${lap}`, tag: false };
  return { text: formatGap(mode === 'interval' ? row.interval : row.gap), tag: false };
};
