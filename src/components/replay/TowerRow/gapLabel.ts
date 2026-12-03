import { formatGap, TowerRow } from '~/lib/replay';
import { GapMode } from '~/state/replay';

const STATUS_TAGS = { pit: 'PIT', out: 'OUT', dsq: 'DSQ' } as const;

interface TimingLabel {
  text: string;
  /* PIT, OUT or DSQ, drawn as a tag */
  tag: boolean;
  /* Said instead of `text` */
  spoken?: string;
}

/*
 * The row's timing column: PIT / OUT / DSQ; the leader's "Leader" (interval mode) or lap
 * (leader mode); otherwise the interval or the gap, a dash while there is none (on the grid)
 */
export const gapLabel = (
  row: TowerRow,
  { mode, lap }: { mode: GapMode; lap: number }
): TimingLabel => {
  if (row.status !== 'running') return { text: STATUS_TAGS[row.status], tag: true };
  if (row.position === 1)
    return { text: mode === 'interval' ? 'Leader' : `Lap ${lap}`, tag: false };
  const gap = formatGap(mode === 'interval' ? row.interval : row.gap);
  return gap ? { text: gap, tag: false } : { text: '–', tag: false, spoken: 'No gap yet' };
};
