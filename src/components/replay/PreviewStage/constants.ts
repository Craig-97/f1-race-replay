export const STAGE_CLASS = 'flex min-w-0 flex-col gap-3';
export const STATUS_CLASS = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1';
/* Phones: the map over the tower. From 768px: side by side, the tower on the right. */
export const BODY_CLASS = 'flex flex-col gap-3 md:flex-row md:items-center';
export const MAP_COLUMN_CLASS = 'flex min-w-0 flex-col gap-2 md:flex-1';
/* The strip under the circuit is the pause button's, so it never covers the track or a car */
export const MAP_BOX_CLASS =
  'relative flex items-center justify-center px-2 pt-2 pb-13 lg:h-[26rem] xl:h-[28rem]';
/* A tall circuit stops at the desktop map's height beside the tower */
export const MAP_CLASS = 'md:max-h-[28rem]';
export const PAUSE_CLASS = 'absolute right-0 bottom-0 md:right-auto md:left-0';
export const TOWER_CLASS = 'md:w-48 md:shrink-0';
