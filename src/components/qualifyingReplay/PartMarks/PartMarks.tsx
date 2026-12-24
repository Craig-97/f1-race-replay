'use client';

import { partName, qualifyingOf } from '~/lib/qualifying';
import { useReplayStore } from '~/state/replay';

/* Each part's name under its stretch of the scrubber (hidden with it from screen readers) */
export const PartMarks = () => {
  const timeline = useReplayStore(s => s.timeline);
  const qualifying = qualifyingOf(timeline);
  const { parts } = qualifying;
  const share = (tenths: number) => `${(tenths / 10 / timeline.duration) * 100}%`;

  return parts.map(({ start, end }, index) => {
    const from = parts[index - 1]?.end ?? 0;
    return (
      <span
        key={start}
        style={{ left: share(from), width: share(end - from) }}
        className="absolute bottom-0 border-l border-line-strong pl-1 text-left font-display text-[10px] leading-3 font-semibold tracking-[0.06em] text-muted">
        {partName(qualifying, index)}
      </span>
    );
  });
};
