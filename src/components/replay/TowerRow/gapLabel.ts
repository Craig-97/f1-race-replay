import { cn } from '~/lib/cn';
import { formatGap, TowerRow } from '~/lib/replay';
import { formatTyreAge } from '~/lib/season';
import { GapMode } from '~/state/replay';

export const STATUS_TAGS = { pit: 'PIT', garage: 'PIT', out: 'OUT', dsq: 'DSQ' } as const;

/*
 * The PIT / OUT / DSQ tag's look, shared by the tower row and the driver panel's header: PIT
 * filled, OUT and DSQ outlined in the text colour around them
 */
export const statusTagClass = (status: keyof typeof STATUS_TAGS) =>
  cn(
    'rounded-sm px-1.5 py-1 font-display text-xs font-bold tracking-[0.08em]',
    status === 'pit' || status === 'garage' ? 'bg-text text-bg' : 'border border-line-strong'
  );

export interface TimingLabel {
  text: string;
  /* PIT, OUT or DSQ, drawn as a tag */
  tag: boolean;
  /* Said instead of `text` */
  spoken?: string;
  /* Drawn as places gained or lost instead of `text` */
  places?: number;
}

/*
 * The row's timing column: PIT / OUT / DSQ; the leader's "Leader" (interval mode) or lap
 * (leader mode); otherwise the interval or the gap, a dash when there is none. In the other two
 * modes every car has its tyre's age or its places gained or lost.
 */
export const gapLabel = (
  row: TowerRow,
  { mode, lap }: { mode: GapMode; lap: number }
): TimingLabel => {
  if (row.status !== 'running') return { text: STATUS_TAGS[row.status], tag: true };
  if (mode === 'tyres') {
    return row.tyreAge == null
      ? { text: '–', tag: false, spoken: 'Tyre age unknown' }
      : { text: formatTyreAge(row.tyreAge), tag: false };
  }
  if (mode === 'places') {
    return row.places == null
      ? { text: '–', tag: false, spoken: 'No grid place' }
      : { text: '', tag: false, places: row.places };
  }
  if (row.position === 1)
    return { text: mode === 'interval' ? 'Leader' : `Lap ${lap}`, tag: false };
  const gap = formatGap(mode === 'interval' ? row.interval : row.gap);
  if (gap) return { text: gap, tag: false };
  return { text: '–', tag: false, spoken: mode === 'interval' ? 'No interval' : 'No gap' };
};
