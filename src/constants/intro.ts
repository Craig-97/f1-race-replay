/* The landing page's lights-out intro: the names its script, CSS (`motion.css`) and hook share */

/* `sessionStorage`: set once the intro has played in this tab */
export const INTRO_STORAGE_KEY = 'intro-played';

/* CSS animations that end at lights out, and when the gantry has left */
export const INTRO_LIGHTS_OUT_ANIMATION = 'intro-lights-out';
export const INTRO_EXIT_ANIMATION = 'intro-gantry-out';

/* The skip button's marker, and the preview's pause button, which takes its focus */
export const SKIP_INTRO_ATTRIBUTE = 'data-skip-intro';
export const PREVIEW_PAUSE_ID = 'preview-pause';
