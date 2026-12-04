/* Replay seconds per wall-clock second: a ~90 s opening lap loops in about 18 s */
export const PREVIEW_SPEED = 5;

/* The still frame shown with reduced motion: seconds after lights out, the cars strung out */
export const STILL_AFTER_LIGHTS_OUT = 20;

/*
 * Replay seconds before the excerpt's end at which it loops, so the clock never gets to the end
 * and the preview is never "ended"
 */
export const LOOP_LEAD = 1;

/* How much of the preview has to be on screen for it to play */
export const IN_VIEW_AMOUNT = 0.2;

/* The loop: the preview fades out, goes back to the grid, fades in and holds there */
export const LOOP_FADE_OUT = { duration: 0.25, ease: 'easeOut' } as const;
export const LOOP_FADE_IN = { duration: 0.3, ease: 'easeOut' } as const;
export const LOOP_HOLD_MS = 1000;
