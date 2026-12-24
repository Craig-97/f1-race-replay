// The Podium heading and the results error's
export const SECTION_HEADING = 'font-display text-2xl leading-none font-bold uppercase italic';

/* The race page's tabs, in order. `key` is the route segment under the race, bar the first */
export const RACE_TABS = [
  { key: 'classification', label: 'Classification' },
  { key: 'qualifying', label: 'Qualifying' },
  { key: 'lap-chart', label: 'Lap chart' },
  { key: 'tyres', label: 'Tyres' },
  { key: 'fastest-laps', label: 'Fastest laps' },
  { key: 'compare', label: 'Compare' },
  { key: 'championship', label: 'Championship' }
] as const;

/* Last, on sprint weekends only */
export const SPRINT_TAB = { key: 'sprint', label: 'Sprint' } as const;

export type RaceTabKey = (typeof RACE_TABS)[number]['key'] | typeof SPRINT_TAB.key;

/*
 * The tab bar sticks to the top, so it can be reached from anywhere in a long table. It's 37px
 * tall (39px from sm): RaceTabPanel's scroll margin matches.
 */
export const RACE_TAB_BAR = 'sticky top-0 z-20 mt-12 bg-bg sm:mt-16';

// All eight fit from xl; below it the bar scrolls sideways, a cut-off tab showing there are more
export const RACE_TAB_WIDTH = 'w-30 text-base sm:w-36 sm:text-lg';
