/* How much of the box round the plot each side's labels take */
export const PLOT = 'absolute top-3 bottom-7 left-9';
// Room for a driver code at each line's end, or none
export const PLOT_RIGHT = { labels: 'right-11', none: 'right-1' } as const;

// Screen pixels: the strokes don't stretch with the plot
export const DASH = '5 4';
