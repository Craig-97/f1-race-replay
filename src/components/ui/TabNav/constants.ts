/* The tab row's classes, shared with skeletons of it so it doesn't move when the tabs arrive */

// At 375px a row that doesn't fit scrolls sideways on its own
export const TAB_SCROLLER = '-mx-4 [scrollbar-width:none] overflow-x-auto px-4 sm:mx-0 sm:px-0';
export const TAB_ROW = 'relative min-w-max border-b border-line';
export const TAB_LIST = 'flex';
// On each tab's box; a caller's width (and smaller type) classes override it
export const TAB_ITEM = 'text-xl';
export const TAB_LABEL =
  'block rounded-t-md pt-2 pb-3 text-center font-display leading-none font-semibold tracking-[0.04em] whitespace-nowrap';
