'use client';

import { useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useViewBoxScale } from '~/hooks';
import { startTick } from '~/lib/track';
import { useReplayStore } from '~/state/replay';
import { CarMarker } from '../CarMarker';
import { TrackStatusTint } from '../TrackStatusTint';

const LINE = {
  fill: 'none',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  vectorEffect: 'non-scaling-stroke'
} as const;

/*
 * The circuit from the replay's own data with every car on it. The cars sit on the drawn line
 * (their distance round the lap, placed on the outline), driven by the replay clock.
 */
export const TrackMap = ({ raceName }: { raceName: string }) => {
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
      className="block h-auto max-h-[60vh] w-full fade-in overflow-visible lg:h-full lg:max-h-none">
      {/* Track bed, then its lighter centre line */}
      <path d={track.path} stroke="rgb(255 255 255 / 0.1)" strokeWidth={14} {...LINE} />
      <path d={track.path} stroke="rgb(255 255 255 / 0.35)" strokeWidth={1.5} {...LINE} />
      {/* Tinted for SC, VSC and red flag (and a green flash), under the start tick and the cars */}
      <TrackStatusTint path={track.path} />
      <line {...tick} stroke="var(--color-text)" strokeWidth={3} {...LINE} />
      {drivers
        .filter(driver => (progress[driver.number]?.length ?? 0) > 0)
        .toSorted((a, b) => Number(a.number === focus) - Number(b.number === focus))
        .map(driver => (
          <CarMarker key={driver.number} driver={driver} unit={unit} />
        ))}
    </svg>
  );
};
