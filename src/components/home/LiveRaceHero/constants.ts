/* The page column and the panel, as `LatestRaceHero`'s */
export const WRAPPER_CLASS = 'page-container pt-4 sm:pt-8';
export const SECTION_CLASS = 'relative overflow-hidden rounded-2xl border border-line bg-panel';

/*
 * Placed by row, as DOM order is the tab order (skip, replay link, preview). Phones: one column
 * of text, link, preview, then date and winner, so the link stays on the first screen. From 768px
 * the date and winner move up under the text. From 1024px the text is a column beside the
 * preview, centred on it by the two outer rows. Up to 1279px that column is only as wide as the
 * headline's two lines at its smaller size, which leaves the circuit the rest.
 */
export const GRID_CLASS =
  'relative grid grid-cols-1 gap-y-5 p-5 sm:p-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:grid-rows-[1fr_auto_auto_auto_1fr] lg:gap-x-6 lg:gap-y-0 lg:p-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] xl:gap-x-10 xl:p-10';
/*
 * The skip button shares the preview's first cell, at its top right: centred on the status line,
 * whose race clock makes way for it
 */
export const SKIP_CLASS =
  'z-10 col-start-1 row-start-3 -mt-3 self-start justify-self-end md:row-start-4 lg:col-start-2 lg:row-start-1';
export const TEXT_CLASS = 'row-start-1 flex flex-col gap-3 lg:col-start-1 lg:row-start-2';
export const LINK_CLASS =
  'entrance-item row-start-2 justify-self-start [--entrance-index:3] md:row-start-3 lg:col-start-1 lg:row-start-4 lg:mt-5';
export const STAGE_CLASS =
  'col-start-1 row-start-3 min-w-0 md:row-start-4 lg:col-start-2 lg:row-span-full lg:row-start-1';
export const DETAILS_CLASS =
  'entrance-item row-start-4 flex flex-col items-start gap-3 [--entrance-index:4] md:row-start-2 lg:col-start-1 lg:row-start-3 lg:mt-5';

export const HEADLINE = 'Rewatch every Grand Prix';
export const HEADLINE_CLASS =
  'font-display text-4xl leading-[0.95] font-bold text-balance uppercase italic sm:text-6xl lg:text-5xl xl:text-6xl';
/* A bar in the winner's team colour under the headline */
export const STREAK_CLASS = 'intro-streak mt-3 block h-[3px] w-24 rounded-full';
