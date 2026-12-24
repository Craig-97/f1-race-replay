// The row fade staggers 15 ms a row, capped so the last rows don't wait long
export const ROW_STAGGER = 0.015;
export const MAX_DELAY = 0.3;

// The outer cells keep clear of the panel edge at every width (sm:px-3 alone would undo that)
export const CELL =
  'px-1.5 py-3 align-middle first:pl-4 last:pr-5 sm:px-3 sm:first:pl-5 sm:last:pr-5';

export const TABLE = 'w-full border-collapse text-left text-sm';

// The driver cell: team bar, code, then the surname (375px) or full name
export const DRIVER = 'flex items-center gap-2 sm:gap-2.5';
export const CODE = 'w-8 shrink-0 sm:w-9';

// The grid place under the surname at 375px, in line with it (past the team bar and code)
export const GRID_LINE = 'mt-1 flex items-center gap-1.5 pl-13 text-xs sm:hidden';

// Hidden at 375px, where the table keeps Pos, Driver, Time/Gap and Points
export const WIDE_ONLY = 'max-sm:hidden';
