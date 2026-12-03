/*
 * How far to turn each circuit (degrees anticlockwise, OpenF1's x/y with y up) so its outline
 * matches the map F1 shows on broadcasts and in live timing. Keyed by OpenF1 `circuit_key`.
 * Values match the rotations MultiViewer (the F1 live-timing app) publishes, except Kuala Lumpur,
 * which it has no map for (set by eye: both straights level, turn 1 on the right). Circuits not
 * listed keep the principal-axis fit (long side horizontal): Madring, whose broadcast map isn't
 * settled yet. OpenF1's coordinates have the right handedness, so no circuit needs a mirror flip.
 */
export const MAP_ROTATION: Record<number, number> = {
  2: 92, // Silverstone
  4: 40, // Hungaroring
  6: 0, // Imola
  7: 91, // Spa-Francorchamps
  9: 0, // Austin
  10: 44, // Melbourne
  12: 0, // Kuala Lumpur
  14: 258, // Interlagos
  15: 303, // Catalunya
  19: 1, // Spielberg
  22: 315, // Monte Carlo
  23: 62, // Montreal
  39: 95, // Monza
  46: 49, // Suzuka
  49: 237, // Shanghai
  55: 0, // Zandvoort
  61: 335, // Singapore
  63: 92, // Sakhir
  65: 36, // Mexico City
  70: 280, // Yas Marina
  144: 357, // Baku
  149: 104, // Jeddah
  150: 61, // Lusail
  151: 2, // Miami
  152: 90 // Las Vegas
};
