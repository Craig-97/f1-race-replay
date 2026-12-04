/* The Championship tab's layout, shared with its skeleton */

/*
 * The line about the comparison, wrapping, with Before / After at its natural width. As tall as
 * the toggle, or on a phone as the longest line (three, on a sprint weekend), whatever is in it,
 * so the tables don't move when the skeleton gives way.
 */
export const STANDINGS_CONTROLS = 'flex min-h-15 items-center gap-4 sm:min-h-11.5';
export const STANDINGS_LINE = 'min-w-0 flex-1 text-sm';
// Side by side from lg, drivers the wider (less so below xl, so team names stay on one line);
// one at a time below
export const STANDINGS_GRID =
  'grid gap-6 lg:grid-cols-[7fr_6fr] lg:items-start xl:grid-cols-[3fr_2fr]';
export const STANDINGS_PANEL = 'flex min-w-0 flex-col gap-4';
// Below lg the switch names the table
export const STANDINGS_PANEL_HEADING = 'max-lg:sr-only';
// The Drivers / Constructors switch
export const STANDINGS_SWITCH = 'lg:hidden';
