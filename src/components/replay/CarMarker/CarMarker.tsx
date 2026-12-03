'use client';

import { motion, useReducedMotion, useTransform } from 'motion/react';
import { CarStatus, distanceAt, pointAt, ReplayDriver } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';

interface CarMarkerProps {
  driver: ReplayDriver;
  /* ViewBox units per CSS pixel, so the dot keeps its size on screen */
  unit: number;
}

// On-screen sizes, CSS pixels
const RADIUS = 6;
const RING_WIDTH = 2.5;
const HALO_GAP = 3;

// Running cars are solid; a car in the pit lane is dimmed; a retired one fades out
const OPACITY: Record<CarStatus, number> = { running: 1, pit: 0.4, out: 0, dsq: 0 };

/*
 * One car on the track map, in its team colour (the team's second car is a ring). It moves
 * every frame with the replay clock through a motion value, so React never re-renders for it;
 * only a change of status or leader (at most 4 times a second) does.
 */
export const CarMarker = ({ driver, unit }: CarMarkerProps) => {
  const reduceMotion = useReducedMotion();
  const clock = useReplayStore(s => s.clock);
  const series = useReplayStore(s => s.timeline.progress[driver.number]);
  const track = useReplayStore(s => s.timeline.track);
  const status = useReplayStore(
    s => s.tower.rows.find(row => row.driver === driver.number)?.status ?? 'out'
  );
  const leads = useReplayStore(s => s.tower.rows[0]?.driver === driver.number);
  const transform = useTransform(clock, time => {
    const { x, y } = pointAt(track, distanceAt(series, time) ?? 0);
    return `translate(${x}px, ${y}px)`;
  });
  const ring = driver.marker === 'ring';

  return (
    <motion.g
      data-driver={driver.code}
      style={{ transform }}
      initial={false}
      animate={{ opacity: OPACITY[status] }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: 'easeOut' }}>
      {leads ? (
        <circle
          r={(RADIUS + HALO_GAP) * unit}
          fill="none"
          stroke="var(--color-text)"
          strokeWidth={1.25 * unit}
        />
      ) : null}
      <circle
        r={(ring ? RADIUS - RING_WIDTH / 2 : RADIUS) * unit}
        fill={ring ? 'var(--color-bg)' : driver.colour}
        stroke={ring ? driver.colour : 'none'}
        strokeWidth={RING_WIDTH * unit}
      />
    </motion.g>
  );
};
