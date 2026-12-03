import { TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { Winner } from '~/lib/season';

interface WinnerTagProps {
  winner: Winner;
  // lg (the latest race hero) adds the driver's full name
  size?: 'md' | 'lg';
}

/* "Winner | NOR", with the team colour */
export const WinnerTag = ({ winner, size = 'md' }: WinnerTagProps) => (
  <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
    <span className="eyebrow">Winner</span>
    <span className="inline-flex items-center gap-2">
      <TeamBar colour={winner.teamColour} className={cn(size === 'lg' && 'h-6 w-1.5')} />
      <span
        className={cn(
          'font-display leading-none font-bold italic',
          size === 'lg' ? 'text-3xl' : 'text-lg'
        )}>
        {winner.code}
      </span>
    </span>
    {size === 'lg' ? <span className="text-muted">{winner.name}</span> : null}
  </p>
);
