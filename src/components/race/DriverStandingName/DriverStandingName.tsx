import { TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { DriverStandingRow } from '~/lib/season';
import { CODE, DRIVER } from '../Classification/constants';

/*
 * A driver in the championship table: team bar, code, then the surname (375px) or full name. One
 * who isn't in the race's classification is muted and tagged.
 */
export const DriverStandingName = ({ driver }: { driver: DriverStandingRow }) => (
  <span className="flex flex-col items-start gap-y-0.5 sm:flex-row sm:items-center sm:gap-x-2">
    <span className={DRIVER}>
      <TeamBar colour={driver.teamColour} />
      <span
        className={cn(
          CODE,
          'font-display text-base leading-none font-bold italic',
          !driver.raced && 'text-muted'
        )}>
        {driver.code}
      </span>
      <span aria-hidden="true" className="text-pretty text-muted sm:hidden">
        {driver.surname}
      </span>
      <span className="text-pretty text-muted max-sm:sr-only">{driver.name}</span>
    </span>
    {/* Its own line at 375px, in line with the code */}
    {driver.raced ? null : (
      <span className="pl-3 text-xs text-pretty text-faint sm:pl-0">Not in the race</span>
    )}
  </span>
);
