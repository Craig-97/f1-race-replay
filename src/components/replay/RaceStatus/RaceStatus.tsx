import { LapCounter } from '../LapCounter';
import { TrackStatusChip } from '../TrackStatusChip';

interface RaceStatusProps {
  /* tower: the header of the timing tower (desktop). bar: the bar above the map (phones). */
  variant: 'tower' | 'bar';
}

/*
 * The replay's live status: the leader's lap and the track status chip. In the tower's header
 * the lap is big on the left with the chip on the right; in the bar above the map on phones it
 * is a row of lap and chip. `ReplayLayout` shows one of the two, so only one is ever read out.
 */
export const RaceStatus = ({ variant }: RaceStatusProps) =>
  variant === 'tower' ? (
    <div className="flex h-14 items-center justify-between gap-3">
      <LapCounter size="lg" />
      <div className="flex flex-col items-end gap-1">
        <TrackStatusChip />
      </div>
    </div>
  ) : (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <LapCounter size="lg" />
        <TrackStatusChip />
      </div>
    </div>
  );
