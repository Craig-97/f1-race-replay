export const INTRO = 'Pick a Grand Prix and rewatch it as live timing.';

/*
 * The season heading by its level: the page's own headline on a season page; under the live
 * hero's on `/`, so smaller. Race card titles sit one level below it.
 */
export const HEADINGS = {
  1: { Tag: 'h1', size: 'text-5xl sm:text-7xl', cardLevel: 2 },
  2: { Tag: 'h2', size: 'text-4xl sm:text-5xl', cardLevel: 3 }
} as const;

export const GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
