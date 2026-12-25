import { Transition } from 'motion/react';

/* Sliding "you are here" indicators: season tabs underline, segmented control pill */
export const INDICATOR_SPRING = {
  type: 'spring',
  bounce: 0.2,
  visualDuration: 0.35
} satisfies Transition;

/* The same, stopping dead: a filled pill that overshot would leave its row's frame */
export const PILL_SPRING = { ...INDICATOR_SPRING, bounce: 0 };

/*
 * Circuit outlines drawing themselves (pathLength 0 → 1): cards, race heroes, the replay loader
 */
export const OUTLINE_DRAW_EASE = [0.22, 1, 0.36, 1] as const;

/* Timing tower rows sliding to their new places */
export const TOWER_REORDER_SPRING = {
  type: 'spring',
  bounce: 0.15,
  visualDuration: 0.35
} satisfies Transition;

/* A badge appearing on a timing tower row */
export const TOWER_BADGE_ENTER = { duration: 0.15, ease: 'easeOut' } as const;

/*
 * A new fastest lap on a timing tower row: a purple band crossing it, then a tint for as long as
 * the lap time shows (seconds)
 */
export const FASTEST_LAP_SHOWS = 4;
export const FASTEST_LAP_SWEEP = { duration: 0.8, ease: 'easeOut' } as const;
export const FASTEST_LAP_TINT = {
  duration: FASTEST_LAP_SHOWS,
  times: [0, 0.08, 0.92, 1],
  ease: 'easeOut'
} satisfies Transition;

/* What the scrubber says about the moment under the pointer, coming and going */
export const SCRUB_PREVIEW_FADE = { duration: 0.1, ease: 'easeOut' } as const;

/* The track map car under the pointer or focus growing */
export const CAR_HIGHLIGHT_SPRING = {
  type: 'spring',
  bounce: 0.3,
  visualDuration: 0.25
} satisfies Transition;

/* The start-light gantry sliding in over the map, and back out after lights out */
export const GANTRY_ENTER_SPRING = {
  type: 'spring',
  bounce: 0.2,
  visualDuration: 0.5
} satisfies Transition;

export const GANTRY_EXIT_SPRING = {
  type: 'spring',
  bounce: 0,
  visualDuration: 0.4
} satisfies Transition;

/* Where the gantry and the mute button sit when they are off the top of the map panel */
export const GANTRY_OFFSCREEN = { y: '-140%', opacity: 0 } as const;

/* The gantry's and the mute button's opacity fade on the way in (seconds) */
export const GANTRY_FADE = { duration: 0.2, ease: 'easeOut' } as const;

/* How long the track's green flash lasts after a restart (seconds) */
export const FLASH_SECONDS = 1.1;

/* The championship panel just picked in the Drivers / Constructors switch fading in */
export const STANDINGS_PANEL_FADE = { duration: 0.15, ease: 'easeOut' } as const;

/* Championship rows sliding between their places before and after a race: slow enough to read */
export const STANDINGS_REORDER_SPRING = {
  type: 'spring',
  bounce: 0.2,
  visualDuration: 0.6
} satisfies Transition;

/* What a weekend changed in the championship fading in as the rows settle, and out again at once */
export const STANDINGS_GAIN_FADE_IN = { duration: 0.2, ease: 'easeOut', delay: 0.45 } as const;
export const STANDINGS_GAIN_FADE_OUT = { duration: 0.15, ease: 'easeOut' } as const;

/* Switching with no animation, for reduced motion */
export const INSTANT = { duration: 0 } as const;

/* A start light coming on: overshoots to about 1.08, then settles */
export const LIGHT_ON_SPRING = {
  type: 'spring',
  bounce: 0.35,
  visualDuration: 0.3
} satisfies Transition;

/* The Play / Pause icons swapping */
export const PLAY_ICON_SPRING = {
  type: 'spring',
  bounce: 0,
  visualDuration: 0.2
} satisfies Transition;

/* The weather chip's wind arrow turning to a new direction */
export const WIND_ARROW_SPRING = {
  type: 'spring',
  bounce: 0.2,
  visualDuration: 0.4
} satisfies Transition;

/* The driver panel's content rising into place as the panel opens */
export const DRIVER_PANEL_SPRING = {
  type: 'spring',
  bounce: 0.15,
  visualDuration: 0.3
} satisfies Transition;

/* The driver panel and what changes in it (another driver, a sector showing) fading in */
export const DRIVER_PANEL_FADE = { duration: 0.2, ease: 'easeOut' } as const;
export const DRIVER_PANEL_SWITCH_FADE = { duration: 0.15, ease: 'easeOut' } as const;

/* The card for an event the replay just played through, over the map */
export const EVENT_CARD_SPRING = {
  type: 'spring',
  bounce: 0.2,
  visualDuration: 0.35
} satisfies Transition;
export const EVENT_CARD_FADE = { duration: 0.15, ease: 'easeOut' } as const;

/* A new live lap row arriving at the top of the driver panel's lap table */
export const LAP_ROW_ENTER_SPRING = {
  type: 'spring',
  bounce: 0.2,
  visualDuration: 0.3
} satisfies Transition;

/* A stint's segment in the driver panel's tyre strip growing by a lap */
export const STINT_GROW_SPRING = {
  type: 'spring',
  bounce: 0,
  visualDuration: 0.35
} satisfies Transition;
