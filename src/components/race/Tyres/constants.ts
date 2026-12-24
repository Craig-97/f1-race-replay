// A driver's row: their code, then their stints on a scale of the race's laps
export const TYRE_ROW =
  'grid min-h-6 grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[11rem_minmax(0,1fr)]';
export const TYRE_BAR = 'h-6';

// Each row's bar starts growing this long after the one above
export const BAR_STAGGER = 0.015;

// What fits in a stint, by its own width: its letter, then its laps too
export const FITS_LETTER = 'hidden @min-[10px]:inline';
export const FITS_LAPS = 'hidden @min-[34px]:inline';
