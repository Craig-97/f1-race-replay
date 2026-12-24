import { SessionKind } from '~/lib/season';

/* The sessions with a page of their own, by its route segment under the race */
export const SESSION_SEGMENTS: ReadonlySet<string> = new Set<SessionKind>([
  'practice-1',
  'practice-2',
  'practice-3',
  'sprint-qualifying',
  'sprint',
  'qualifying'
]);

/* The race's own tabs, in order, under the session switcher. `key` is the route segment under the race, bar the first */
export const RACE_TABS = [
  { key: 'classification', label: 'Classification' },
  { key: 'lap-chart', label: 'Lap chart' },
  { key: 'tyres', label: 'Tyres' },
  { key: 'fastest-laps', label: 'Fastest laps' },
  { key: 'compare', label: 'Compare' },
  { key: 'championship', label: 'Championship' }
] as const;

export type RaceTabKey = (typeof RACE_TABS)[number]['key'];

/*
 * The tab bar sticks to the top, so it can be reached from anywhere in a long table. It's 37px
 * tall (39px from sm): RaceTabPanel's scroll margin matches.
 */
export const RACE_TAB_BAR = 'sticky top-0 z-20 mt-6 bg-bg sm:mt-8';

// All six fit from lg; below it the bar scrolls sideways, a cut-off tab showing there are more
export const RACE_TAB_WIDTH = 'w-27 text-base sm:w-36 sm:text-lg';

/*
 * The session switcher, shared with its skeleton: equal cells, so the pill behind the one on screen
 * is exactly one wide. A row too wide for the page scrolls on its own.
 */
export const SESSION_BAR =
  'mt-12 -mx-4 [scrollbar-width:none] overflow-x-auto px-4 sm:mx-0 sm:mt-16 sm:px-0';
export const SESSION_ROW = 'relative w-fit rounded-lg border border-line bg-panel p-1';
export const SESSION_LIST = 'grid auto-cols-[1fr] grid-flow-col';
export const SESSION_CELL =
  'flex h-11 flex-col items-center justify-center gap-1 rounded-md px-3.5 font-display text-sm leading-none font-semibold tracking-[0.06em] whitespace-nowrap uppercase sm:px-5';
