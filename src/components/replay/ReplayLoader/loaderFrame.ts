/*
 * The map panel's height until the replay loads, shared by the skeleton and every state of the
 * loader so the controls under it don't move (they move once, as the panel takes the circuit's
 * shape when the map arrives). It holds the longest copy at 375px; from lg the panel's height
 * comes from the screen.
 */
export const LOADER_FRAME = 'w-full min-h-64 sm:min-h-96 lg:h-full lg:min-h-0';
