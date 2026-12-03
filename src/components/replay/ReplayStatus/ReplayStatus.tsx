import { LapCounter } from '../LapCounter';
import { RaceClock } from '../RaceClock';
import { TrackStatusChip } from '../TrackStatusChip';

/* The top bar's live part: lap counter, race clock (under the map on smaller screens), status */
export const ReplayStatus = () => (
  <div className="flex shrink-0 items-center gap-3 sm:gap-4">
    <LapCounter />
    <RaceClock className="hidden lg:block" />
    <TrackStatusChip />
  </div>
);
