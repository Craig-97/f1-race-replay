/* How much of the box round the plot each side's labels take */
export const PLOT = 'absolute top-3 bottom-7 left-9';
// Room for a driver code or a team at each line's end, or none
export const PLOT_RIGHT = { codes: 'right-11', names: 'right-20', none: 'right-1' } as const;

// Screen pixels: the strokes don't stretch with the plot
export const DASH = '5 4';
