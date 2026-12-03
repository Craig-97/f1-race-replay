// The row fade staggers 15 ms a row, capped so the last rows don't wait long
export const ROW_STAGGER = 0.015;
export const MAX_DELAY = 0.3;

// The outer cells keep clear of the panel edge at every width (sm:px-3 alone would undo that)
export const CELL =
  'px-1.5 py-3 align-middle first:pl-4 last:pr-5 sm:px-3 sm:first:pl-5 sm:last:pr-5';

// Hidden at 375px, where the table keeps Pos, Driver, Time/Gap and Points
export const WIDE_ONLY = 'max-sm:hidden';
