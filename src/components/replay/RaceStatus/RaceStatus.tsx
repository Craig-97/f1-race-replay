import { ReactNode } from 'react';
import { cn } from '~/lib/cn';
import { LapCounter } from '../LapCounter';
import { TrackStatusChip } from '../TrackStatusChip';
import { WeatherChip } from '../WeatherChip';

interface RaceStatusProps {
  /* tower: the header of the timing tower (desktop). bar: the bar above the map (phones). */
  variant: 'tower' | 'bar';
  /* How far the session is; the leader's lap by default */
  counter?: ReactNode;
}

/*
 * The replay's live status: the leader's lap on the left and the track status chip on the right.
 * In the bar above the map on phones the weather chip sits under them; on desktop it is over
 * the map instead (`ReplayMap`). `ReplayLayout` shows one of the two, so only one is ever read
 * out.
 */
export const RaceStatus = ({ variant, counter }: RaceStatusProps) => (
  <div className={cn('flex flex-col gap-2', variant === 'tower' && 'h-10 justify-center')}>
    <div
      className={cn('flex items-center justify-between gap-3', variant === 'bar' ? 'h-8' : 'h-10')}>
      {counter ?? <LapCounter size="lg" />}
      <TrackStatusChip />
    </div>
    {variant === 'bar' ? (
      // Gone for a race without weather data
      <div className="flex empty:hidden">
        <WeatherChip />
      </div>
    ) : null}
  </div>
);
