/* The page column and the panel, as `LatestRaceHero`'s */
export const WRAPPER_CLASS = 'page-container pt-4 sm:pt-8';
export const SECTION_CLASS = 'relative overflow-hidden rounded-2xl border border-line bg-panel';

/*
 * Phones: one column in DOM order (text, replay link, preview, then date and winner), so the
 * link stays on the first screen. From 768px the date and winner move up under the text. From
 * 1024px the text is a column beside the preview, centred on it by the two outer rows.
 */
export const GRID_CLASS =
  'relative flex flex-col gap-5 p-5 sm:p-8 lg:grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:grid-rows-[1fr_auto_auto_auto_1fr] lg:gap-x-6 lg:p-6 xl:gap-x-10 xl:p-10';
export const TEXT_CLASS = 'flex flex-col gap-3 md:order-1 lg:col-start-1 lg:row-start-2';
export const DETAILS_CLASS =
  'entrance-item flex flex-col items-start gap-3 [--entrance-index:4] md:order-2 lg:col-start-1 lg:row-start-3';
export const LINK_CLASS =
  'entrance-item self-start [--entrance-index:3] md:order-3 lg:col-start-1 lg:row-start-4';
export const STAGE_CLASS = 'min-w-0 md:order-4 lg:col-start-2 lg:row-span-full lg:row-start-1';

export const HEADLINE = 'Rewatch every Grand Prix';
export const HEADLINE_CLASS =
  'font-display text-4xl leading-[0.95] font-bold text-balance uppercase italic sm:text-6xl';
