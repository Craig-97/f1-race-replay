import { DriverLink, TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { QualifyingRow } from '~/lib/season';
import { CODE, DRIVER } from '../Classification/constants';

interface SessionDriverProps {
  driver: Pick<QualifyingRow, 'code' | 'name' | 'surname' | 'teamColour'>;
  year: number;
}

/* A results table's driver: team bar, code, then the surname (375px) or full name */
export const SessionDriver = ({ driver, year }: SessionDriverProps) => (
  <span className={DRIVER}>
    <TeamBar colour={driver.teamColour} />
    <span className={cn(CODE, 'font-display text-base leading-none font-bold italic')}>
      {driver.code}
    </span>
    <DriverLink year={year} code={driver.code} className="text-pretty text-muted">
      <span aria-hidden="true" className="sm:hidden">
        {driver.surname}
      </span>
      <span className="max-sm:sr-only">{driver.name}</span>
    </DriverLink>
  </span>
);
