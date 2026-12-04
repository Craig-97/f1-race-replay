import { TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { DriverStandingRow } from '~/lib/season';
import { CODE, DRIVER } from '../Classification/constants';

/* A driver in the championship table: team bar, code, then the surname (375px) or full name */
export const DriverStandingName = ({ driver }: { driver: DriverStandingRow }) => (
  <span className={DRIVER}>
    <TeamBar colour={driver.teamColour} />
    <span className={cn(CODE, 'font-display text-base leading-none font-bold italic')}>
      {driver.code}
    </span>
    <span aria-hidden="true" className="text-pretty text-muted sm:hidden">
      {driver.surname}
    </span>
    <span className="text-pretty text-muted max-sm:sr-only">{driver.name}</span>
  </span>
);
