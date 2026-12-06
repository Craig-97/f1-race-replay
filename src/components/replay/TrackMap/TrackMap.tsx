'use client';

import { useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { TRACK_LINE } from '~/constants';
import { useViewBoxScale } from '~/hooks';
import { cn } from '~/lib/cn';
import { startTick } from '~/lib/track';
import { useReplayStore } from '~/state/replay';
import { CarMarker } from '../CarMarker';
import { TrackStatusTint } from '../TrackStatusTint';

interface TrackMapProps {
  raceName: string;
  /* Sizes it for where it is; by default it fills the replay's map panel */
  className?: string;
}

/*
 * The circuit from the replay's own data with every car on it. The cars sit on the drawn line
 * (their distance round the lap, placed on the outline), driven by the replay clock.
 */
export const TrackMap = ({ raceName, className }: TrackMapProps) => {
  const ref = useRef<SVGSVGElement>(null);
  const { track, drivers, progress, focus } = useReplayStore(
    useShallow(s => ({
      track: s.timeline.track,
      drivers: s.timeline.drivers,
      progress: s.timeline.progress,
      // The emphasised car is drawn last, on top of the others
      focus: s.highlighted ?? s.pinned
    }))
  );
  const unit = useViewBoxScale(ref, track.viewBox);
  const tick = startTick({
    name: raceName,
    path: track.path,
    viewBox: track.viewBox,
    start: [track.points[0], track.points[1]],
    startAngle: track.startAngle
  });

  return (
    <svg
      ref={ref}
      role="img"
      aria-label={`Track map of the ${raceName}, with every car's position`}
      viewBox={track.viewBox.join(' ')}
      preserveAspectRatio="xMidYMid meet"
      className={cn(
        'block h-auto max-h-[60vh] w-full fade-in overflow-visible lg:h-full lg:max-h-none',
        className
      )}>
      {/* Track bed, then its lighter centre line */}
      <path d={track.path} stroke="rgb(255 255 255 / 0.1)" strokeWidth={14} {...TRACK_LINE} />
      <path d={track.path} stroke="rgb(255 255 255 / 0.35)" strokeWidth={1.5} {...TRACK_LINE} />
      {/* Tinted for SC, VSC and red flag (and a green flash), under the start tick and the cars */}
      <TrackStatusTint path={track.path} />
      <line {...tick} stroke="var(--color-text)" strokeWidth={3} {...TRACK_LINE} />
      {drivers
        .filter(driver => (progress[driver.number]?.length ?? 0) > 0)
        .toSorted((a, b) => Number(a.number === focus) - Number(b.number === focus))
        .map(driver => (
          <CarMarker key={driver.number} driver={driver} unit={unit} />
        ))}
    </svg>
  );
};
