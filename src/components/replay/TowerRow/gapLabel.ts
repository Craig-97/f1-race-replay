import { formatGap, TowerRow } from '~/lib/replay';
import { GapMode } from '~/state/replay';

export const STATUS_TAGS = { pit: 'PIT', out: 'OUT', dsq: 'DSQ' } as const;

interface TimingLabel {
  text: string;
  /* PIT, OUT or DSQ, drawn as a tag */
  tag: boolean;
  /* Said instead of `text` */
  spoken?: string;
}

/*
 * The row's timing column: PIT / OUT / DSQ; the leader's "Leader" (interval mode) or lap
 * (leader mode); otherwise the interval or the gap, a dash when there is none
 */
export const gapLabel = (
  row: TowerRow,
  { mode, lap }: { mode: GapMode; lap: number }
): TimingLabel => {
  if (row.status !== 'running') return { text: STATUS_TAGS[row.status], tag: true };
  if (row.position === 1)
    return { text: mode === 'interval' ? 'Leader' : `Lap ${lap}`, tag: false };
  const gap = formatGap(mode === 'interval' ? row.interval : row.gap);
  if (gap) return { text: gap, tag: false };
  return { text: '–', tag: false, spoken: mode === 'interval' ? 'No interval' : 'No gap' };
};
