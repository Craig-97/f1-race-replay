import { TrackStatus } from '~/lib/replay';

/* The track's tint per status; green and the chequered flag leave the track as it is */
export const TINTS: Partial<Record<TrackStatus, string>> = {
  sc: 'var(--color-flag-yellow)',
  vsc: 'var(--color-flag-yellow)',
  red: 'var(--color-flag-red)'
};

export const FLASH_COLOUR = 'var(--color-flag-green)';

/* A wide soft bed and a brighter centre line, as on the track itself (stroke opacity, then width) */
export const BED = { strokeOpacity: 0.34, strokeWidth: 14 } as const;
export const CENTRE = { strokeOpacity: 0.9, strokeWidth: 1.5 } as const;

/* The tint fading in and out */
export const TINT_FADE = { duration: 0.35, ease: 'easeOut' } as const;

/* The green flash: quick in, a short hold, then out (over `FLASH_SECONDS`) */
export const FLASH_SECONDS = 1.1;
export const FLASH_KEYFRAMES = [0, 1, 1, 0];
export const FLASH_TIMES = [0, 0.15, 0.5, 1];

export const INSTANT = { duration: 0 } as const;
