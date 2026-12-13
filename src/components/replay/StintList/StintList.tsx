import { TyreBadge } from '~/components/ui';
import { cn } from '~/lib/cn';
import { DriverStint } from '~/lib/replay';

/* "New", "Used, 3 laps", or nothing when OpenF1 doesn't say */
const ageWhenFitted = (age: number | null) => {
  if (age === null) return null;
  if (age === 0) return 'New';
  return `Used, ${age} ${age === 1 ? 'lap' : 'laps'}`;
};

const lapRange = ({ firstLap, lastLap }: DriverStint) => {
  if (lastLap === null) return `Lap ${firstLap} on`;
  return lastLap === firstLap ? `Lap ${firstLap}` : `Laps ${firstLap}–${lastLap}`;
};

/* The stints so far in words: tyre, laps ("Lap 33 on" for the one in use) and age when fitted */
export const StintList = ({ stints, className }: { stints: DriverStint[]; className?: string }) => (
  <ul aria-label="Stints" className={cn('flex gap-x-4 gap-y-1.5 text-sm', className)}>
    {stints.map(stint => {
      const age = ageWhenFitted(stint.tyreAgeAtStart);
      return (
        <li key={stint.firstLap} className="flex items-center gap-2 whitespace-nowrap">
          <TyreBadge compound={stint.compound} />
          <span className="tabular-nums">{lapRange(stint)}</span>
          {age ? <span className="text-xs text-faint">{age}</span> : null}
        </li>
      );
    })}
  </ul>
);
