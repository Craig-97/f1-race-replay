import { TyreBadge } from '~/components/ui';
import { cn } from '~/lib/cn';
import { DriverStint } from '~/lib/replay';

interface StintListProps {
  stints: DriverStint[];
  /*
   * `full`: "Laps 1–32  Used, 3 laps", one stint a line (the wide panel). `compact`: short chips,
   * "1–32  Used 3", about three to a line at 375px (phones), read out in full
   */
  variant: 'full' | 'compact';
  className?: string;
}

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

/* The chip's short forms: "33–" for the stint in use, "Used 3" */
const shortRange = ({ firstLap, lastLap }: DriverStint) => {
  if (lastLap === null) return `${firstLap}–`;
  return lastLap === firstLap ? `${firstLap}` : `${firstLap}–${lastLap}`;
};

const shortAge = (age: number | null) => {
  if (age === null) return null;
  return age === 0 ? 'New' : `Used ${age}`;
};

const Full = ({ stint }: { stint: DriverStint }) => {
  const age = ageWhenFitted(stint.tyreAgeAtStart);
  return (
    <li className="flex items-center gap-2 whitespace-nowrap">
      <TyreBadge compound={stint.compound} />
      <span className="tabular-nums">{lapRange(stint)}</span>
      {age ? <span className="text-xs text-faint">{age}</span> : null}
    </li>
  );
};

const Compact = ({ stint }: { stint: DriverStint }) => {
  const age = shortAge(stint.tyreAgeAtStart);
  const spokenAge = ageWhenFitted(stint.tyreAgeAtStart);
  return (
    <li className="flex items-center gap-1 whitespace-nowrap">
      <TyreBadge compound={stint.compound} />
      <span aria-hidden="true" className="text-xs tabular-nums">
        {shortRange(stint)}
      </span>
      {age ? (
        <span aria-hidden="true" className="text-[11px] text-faint">
          {age}
        </span>
      ) : null}
      <span className="sr-only">
        {lapRange(stint)}
        {spokenAge ? `, ${spokenAge}` : null}
      </span>
    </li>
  );
};

/*
 * The stints so far in words: tyre, laps ("Lap 33 on" for the one in use) and age when fitted.
 * Compact on phones, so three or four stints don't push the lap table out of a 280px panel.
 */
export const StintList = ({ stints, variant, className }: StintListProps) => (
  <ul
    aria-label="Stints"
    className={cn(
      'flex text-sm',
      variant === 'full' ? 'gap-x-4 gap-y-1.5' : 'flex-wrap gap-x-2.5 gap-y-1.5',
      className
    )}>
    {stints.map(stint =>
      variant === 'full' ? (
        <Full key={stint.firstLap} stint={stint} />
      ) : (
        <Compact key={stint.firstLap} stint={stint} />
      )
    )}
  </ul>
);
