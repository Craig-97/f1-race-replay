import { cn } from '~/lib/cn';
import { formatLocalDate, Race } from '~/lib/season';

interface RaceMetaProps {
  race: Race;
  className?: string;
}

/* When and where, under a race hero's name: local date, circuit, country */
export const RaceMeta = ({ race, className }: RaceMetaProps) => (
  <p className={cn('text-pretty text-muted', className)}>
    <span className="num">{formatLocalDate(race.localDate, { year: true })}</span>
    {' · '}
    {race.circuit}, {race.country}
  </p>
);
