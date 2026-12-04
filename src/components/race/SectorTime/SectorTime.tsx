import { cn } from '~/lib/cn';
import { formatSector } from '~/lib/season';

interface SectorTimeProps {
  // Seconds; null where OpenF1 has none
  seconds: number | null;
  // The quickest value of its sector: purple
  isFastest: boolean;
}

/* One sector time, "–" when there is none */
export const SectorTime = ({ seconds, isFastest }: SectorTimeProps) => (
  <span className={cn('whitespace-nowrap', isFastest && 'text-fastest')}>
    {seconds === null ? '–' : formatSector(seconds)}
    {isFastest ? <span className="sr-only"> Fastest sector</span> : null}
  </span>
);
