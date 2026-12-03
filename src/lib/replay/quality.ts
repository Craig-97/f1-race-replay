import { MIN_POSITION_RATE } from './completeness';
import { PositionQuality } from './types';

// More than this share of the cars with stale positions, or of the lap starts placed from the
// timing because the positions disagreed with it (or left more than 50 m off the line), makes
// the race approximate. Measured: 2026 Hungary ~1 position a second for 21 of 22 cars and 13% of
// lap starts; good races 3.7+ a second and at most 1 lap start in a race.
const MAX_STALE_CAR_SHARE = 0.25;
const MAX_ROUGH_LAP_START_SHARE = 0.05;

export interface CarPositionStats {
  /* Distinct positions a second while racing */
  positionRate: number;
  /* Lap starts (from lap 2) in the car's series */
  lapStarts: number;
  /* Of those, snapped to the timing or more than 50 m off the line */
  roughLapStarts: number;
}

/* Whether the replay's car positions are good, or only approximate (coarse or out-of-sync data) */
export const positionQuality = (cars: CarPositionStats[]): PositionQuality => {
  // Cars that didn't start a second lap say nothing about the data
  const raced = cars.filter(car => car.lapStarts > 0);
  if (raced.length === 0) return 'approximate';
  const stale = raced.filter(car => car.positionRate < MIN_POSITION_RATE).length;
  const lapStarts = raced.reduce((total, car) => total + car.lapStarts, 0);
  const rough = raced.reduce((total, car) => total + car.roughLapStarts, 0);
  return stale / raced.length > MAX_STALE_CAR_SHARE || rough / lapStarts > MAX_ROUGH_LAP_START_SHARE
    ? 'approximate'
    : 'good';
};
