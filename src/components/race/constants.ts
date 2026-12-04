// The Podium heading and the results error's
export const SECTION_HEADING = 'font-display text-2xl leading-none font-bold uppercase italic';

/* The race page's tabs, in order. `key` is the route segment under the race, bar the first */
export const RACE_TABS = [
  { key: 'classification', label: 'Classification' },
  { key: 'fastest-laps', label: 'Fastest laps' },
  { key: 'championship', label: 'Championship' }
] as const;

export type RaceTabKey = (typeof RACE_TABS)[number]['key'];

/*
 * The tab bar sticks to the top, so it can be reached from anywhere in a long table. It's 37px
 * tall (41px from sm): RaceTabPanel's scroll margin matches.
 */
export const RACE_TAB_BAR = 'sticky top-0 z-20 mt-12 bg-bg sm:mt-16';

// Three equal tabs filling a phone; smaller type there, so "Classification" fits its third
export const RACE_TAB_WIDTH = 'min-w-0 flex-1 text-base sm:w-44 sm:flex-none sm:text-xl';
