/* Where the gantry sits when it is off the top of the panel */
export const GANTRY_OFFSCREEN = { y: '-140%', opacity: 0 } as const;

/*
 * The lit state of a lamp's core and glow: scale keyframes from the start value, so every lamp
 * that comes on springs (and overshoots) however it went out. The dark state only fades.
 */
export const CORE_ON = { scale: [0.4, 1], opacity: 1 };
export const GLOW_ON = { scale: [0.6, 1], opacity: 1 };
export const LAMP_OFF = { opacity: 0 } as const;
export const LAMP_CORE_START = { scale: 0.4, opacity: 0 } as const;
export const LAMP_GLOW_START = { scale: 0.6, opacity: 0 } as const;

/* Short ease-out tweens, in seconds (before `forSpeed`) */
export const GANTRY_FADE = { duration: 0.2, ease: 'easeOut' } as const;
export const GANTRY_EXIT_FADE = { duration: 0.3, ease: 'easeOut' } as const;
export const CORE_FADE = { duration: 0.08, ease: 'easeOut' } as const;
export const GLOW_FADE = { duration: 0.35, ease: 'easeOut' } as const;
export const LIGHTS_OUT_FADE = { duration: 0.08, ease: 'easeOut' } as const;

/* Switching with no animation, for reduced motion */
export const INSTANT = { duration: 0 } as const;

export const WRAPPER_CLASS =
  'pointer-events-none absolute inset-x-0 top-3 flex justify-center sm:top-5';
export const BAR_CLASS =
  'flex gap-1.5 rounded-xl border border-line-strong bg-black/85 px-3 py-2.5 backdrop-blur-md sm:gap-2.5 sm:px-4 sm:py-3';
export const HOUSING_CLASS =
  'flex w-8 flex-col items-center gap-1.5 rounded-lg border border-line bg-row py-1.5 sm:w-12 sm:gap-2.5 sm:py-2.5';
export const LAMP_CLASS = 'relative size-5 rounded-full bg-white/6 sm:size-8';
export const CORE_CLASS = 'absolute inset-0 rounded-full bg-signal';
/* About 2.2× the lamp, a static gradient: only its opacity and scale animate */
export const GLOW_CLASS =
  '-inset-[60%] absolute rounded-full bg-[radial-gradient(circle,var(--color-signal)_0%,transparent_70%)]';
