import { cn } from '~/lib/cn';

interface TeamBarProps {
  // Hex team colour, "#3671C6"
  colour: string;
  // Size it with height and width classes
  className?: string;
}

/* A slanted bar in a team's colour, beside a driver's code. Decorative. */
export const TeamBar = ({ colour, className }: TeamBarProps) => (
  <span
    aria-hidden="true"
    className={cn('inline-block h-4 w-1 shrink-0 -skew-x-12 rounded-[1px]', className)}
    style={{ backgroundColor: colour }}
  />
);
