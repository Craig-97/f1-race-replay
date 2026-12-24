import { TyreCompound } from '~/lib/replay';

/* Each compound's fill, from the tyre tokens */
export const COMPOUND_FILL: Record<TyreCompound, string> = {
  soft: 'bg-tyre-soft',
  medium: 'bg-tyre-medium',
  hard: 'bg-tyre-hard',
  intermediate: 'bg-tyre-inter',
  wet: 'bg-tyre-wet',
  unknown: 'bg-line-strong'
};

export const COMPOUND_LETTER: Record<TyreCompound, string> = {
  soft: 'S',
  medium: 'M',
  hard: 'H',
  intermediate: 'I',
  wet: 'W',
  unknown: '?'
};

export const COMPOUND_NAME: Record<TyreCompound, string> = {
  soft: 'Soft',
  medium: 'Medium',
  hard: 'Hard',
  intermediate: 'Intermediate',
  wet: 'Wet',
  unknown: 'Unknown'
};
