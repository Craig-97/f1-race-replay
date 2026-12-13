import { cn } from '~/lib/cn';
import { TimeMark } from '~/lib/replay';
import { formatLapTime, formatSector } from '~/lib/season';
import { MARK_CLASS, MARK_SPOKEN } from './constants';

interface SectorTimeProps {
  // Seconds; null where OpenF1 has none
  seconds: number | null;
  // Purple (the fastest) or green (the driver's personal best)
  mark: TimeMark;
  // A lap time ("1:26.725") instead of a sector ("18.085")
  kind?: 'sector' | 'lap';
}

/* One sector or lap time, "–" when there is none, coloured and named by its mark */
export const SectorTime = ({ seconds, mark, kind = 'sector' }: SectorTimeProps) => {
  const format = kind === 'lap' ? formatLapTime : formatSector;
  return (
    <span
      className={cn(
        'whitespace-nowrap transition-colors duration-150 ease-out',
        mark && MARK_CLASS[mark]
      )}>
      {seconds === null ? '–' : format(seconds)}
      {mark ? <span className="sr-only">{MARK_SPOKEN[kind][mark]}</span> : null}
    </span>
  );
};
