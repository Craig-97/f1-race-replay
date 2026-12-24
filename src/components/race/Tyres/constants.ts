// A driver's row: their code, then their stints on a scale of the race's laps
export const TYRE_ROW =
  'grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[11rem_minmax(0,1fr)]';
export const TYRE_BAR = 'h-6';

// Each row's bar starts growing this long after the one above
export const BAR_STAGGER = 0.015;

/*
 * The smallest share of the race (%) a stint needs for its letter, then for its laps too, to fit on
 * a 375px screen
 */
export const FITS_LETTER = 6;
export const FITS_LAPS = 14;
