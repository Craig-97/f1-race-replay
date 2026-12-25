/* The name column: clipped sideways only (an accent above the line must not be cut) */
export const NAME_CLASS = 'relative flex min-w-0 flex-1 items-baseline overflow-x-clip';
export const NAME_TEXT_CLASS =
  'font-display text-base leading-none font-semibold tracking-[0.04em] whitespace-nowrap uppercase';
/* An invisible copy of the surname, only to measure how wide it is (the text is generated) */
export const NAME_MEASURE_CLASS = 'invisible absolute top-0 left-0 after:content-[attr(data-text)]';
