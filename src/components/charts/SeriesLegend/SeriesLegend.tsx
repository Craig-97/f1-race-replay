import { ChartSeries } from '~/lib/charts';
import { cn } from '~/lib/cn';
import { SeriesKey } from '../SeriesKey';

interface SeriesLegendProps {
  'aria-label': string;
  series: ChartSeries[];
  // The line kept forward
  pinned: string | null;
  onPin: (id: string | null) => void;
  // The line under the pointer or focus
  onPoint: (id: string | null) => void;
}

/* The chart's key: a button per line that keeps it forward; pointing at one or focusing it previews it */
export const SeriesLegend = ({ series, pinned, onPin, onPoint, ...aria }: SeriesLegendProps) => (
  <div role="group" {...aria} className="flex flex-wrap gap-1.5">
    {series.map(({ id, label, name, colour, dashed }) => (
      <button
        key={id}
        type="button"
        aria-pressed={id === pinned}
        aria-label={name}
        onClick={() => onPin(id === pinned ? null : id)}
        onPointerEnter={event => {
          if (event.pointerType === 'mouse') onPoint(id);
        }}
        onPointerLeave={() => onPoint(null)}
        onFocus={event => {
          if (event.target.matches(':focus-visible')) onPoint(id);
        }}
        onBlur={() => onPoint(null)}
        className={cn(
          'inline-flex h-8 min-w-15 cursor-pointer items-center gap-2 rounded-md border px-2 font-display text-sm leading-none font-semibold transition-colors duration-150 ease-snap',
          id === pinned
            ? 'border-line-strong bg-panel-hover text-text'
            : 'border-line text-muted hover:bg-panel hover:text-text'
        )}>
        <SeriesKey colour={colour} dashed={dashed} />
        {label}
      </button>
    ))}
  </div>
);
