import { cn } from '~/lib/cn';
import { CELL } from '../Classification/constants';

/*
 * The fastest laps table's two layouts. Its nine columns only fit from lg. Below that it keeps
 * Pos, Driver, Time and Tyre: the sectors move under the driver, the lap number under the time,
 * and the tyre shows its badge alone.
 */
export const WIDE_ONLY = 'max-lg:hidden';
export const NARROW_ONLY = 'lg:hidden';

// The classification's cell, tighter on phones so the three sectors fit on one line at 375px
export const LAP_CELL = cn(CELL, 'max-sm:px-1 max-sm:first:pl-3 max-sm:last:pr-3');

// The small second line of a cell below lg
export const SECOND_LINE = 'text-xs lg:hidden';

// The tyre: badge, then its age from lg
export const TYRE = 'flex items-center gap-2';
