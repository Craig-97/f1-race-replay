import { RACE_CARD_TRANSITION } from '~/constants';

/* Only a navigation from a card morphs, with the `circuit-morph` rules in motion.css */
export const MORPH_SHARE = { [RACE_CARD_TRANSITION]: 'circuit-morph', default: 'none' };

/* The room the outline is given, measured so the box inside can fit the circuit's shape to it */
export const MORPH_FRAME_CLASS = 'flex size-full items-center justify-center [container-type:size]';
