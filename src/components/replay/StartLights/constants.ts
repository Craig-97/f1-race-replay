/* The gantry's exit fade, in seconds (before `forSpeed`) */
export const GANTRY_EXIT_FADE = { duration: 0.3, ease: 'easeOut' } as const;

export const WRAPPER_CLASS =
  'pointer-events-none absolute inset-x-0 top-3 flex justify-center sm:top-5';
export const BAR_CLASS =
  'flex gap-1.5 rounded-xl border border-line-strong bg-black/85 px-3 py-2.5 backdrop-blur-md sm:gap-2.5 sm:px-4 sm:py-3';
export const HOUSING_CLASS =
  'flex w-8 flex-col items-center gap-1.5 rounded-lg border border-line bg-row py-1.5 sm:w-12 sm:gap-2.5 sm:py-2.5';
