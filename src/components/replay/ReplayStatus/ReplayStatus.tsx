import { LapCounter } from '../LapCounter';
import { RaceClock } from '../RaceClock';
import { TrackStatusChip } from '../TrackStatusChip';

/*
 * The top bar's live part: lap counter, race clock (under the map on smaller screens), status.
 * Its own row on phones, so a long status never squeezes the back link. From sm the clock and
 * the chip keep fixed widths, so nothing beside them shifts as their words change.
 */
export const ReplayStatus = () => (
  <div className="flex h-7 items-center justify-between gap-3 sm:shrink-0 sm:justify-start sm:gap-4">
    <LapCounter />
    <RaceClock className="hidden w-36 text-right lg:block" />
    <TrackStatusChip />
  </div>
);
