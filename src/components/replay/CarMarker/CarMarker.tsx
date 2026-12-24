'use client';

import { useShallow } from 'zustand/react/shallow';
import { m, useReducedMotion, useTransform } from 'motion/react';
import { CAR_HIGHLIGHT_SPRING, INSTANT } from '~/constants';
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

const LABEL_SIZE = 12;

// Running cars are solid; a car in the pit lane is dimmed; a retired one, or one parked in
// its garage, fades out
const OPACITY: Record<CarStatus, number> = {
  running: 1,
  pit: 0.4,
  garage: 0,
  out: 0,
  dsq: 0
};

/* While one car is highlighted in the tower, it grows and the rest fade back */
type Emphasis = 'focused' | 'dimmed' | 'normal';
const EMPHASIS_OPACITY: Record<Emphasis, number> = { focused: 1, dimmed: 0.35, normal: 1 };

const emphasisOf = (driver: number, focus: number | null): Emphasis => {
  if (focus === null) return 'normal';
  return focus === driver ? 'focused' : 'dimmed';
};

/*
 * One car on the track map, in its team colour (the team's second car is a ring). It moves
 * every frame with the replay clock through a motion value, so React never re-renders for it;
 * only a change of status or leader (at most 4 times a second) or of the tower highlight does.
 * The highlighted car grows and shows its code; the others fade back.
 */
export const CarMarker = ({ driver, unit }: CarMarkerProps) => {
  const reduceMotion = useReducedMotion();
  const { clock, series, track, status, leads, emphasis } = useReplayStore(
    useShallow(s => ({
      clock: s.clock,
      series: s.timeline.progress[driver.number],
      track: s.timeline.track,
      status: s.tower.rows.find(row => row.driver === driver.number)?.status ?? 'out',
      leads: s.tower.rows[0]?.driver === driver.number && s.tower.rows[0].gap !== null,
      emphasis: emphasisOf(driver.number, s.highlighted ?? s.pinned)
    }))
  );
  const focused = emphasis === 'focused';
  const transform = useTransform(clock, time => {
    const { x, y } = pointAt(track, distanceAt(series, time) ?? 0);
    return `translate(${x}px, ${y}px)`;
  });
  const ring = driver.marker === 'ring';

  return (
    <m.g
      data-driver={driver.code}
      style={{ transform }}
      initial={false}
      animate={{ opacity: OPACITY[status] * EMPHASIS_OPACITY[emphasis] }}
      transition={reduceMotion ? INSTANT : { duration: 0.3, ease: 'easeOut' }}>
      <m.g
        initial={false}
        animate={{ scale: focused ? 1.6 : 1 }}
        transition={reduceMotion ? INSTANT : CAR_HIGHLIGHT_SPRING}>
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
      </m.g>
      <m.text
        aria-hidden="true"
        y={-(RADIUS * 1.6 + 6) * unit}
        textAnchor="middle"
        fontSize={LABEL_SIZE * unit}
        fill="var(--color-text)"
        stroke="var(--color-bg)"
        strokeWidth={3 * unit}
        paintOrder="stroke"
        className="font-display font-bold tracking-[0.04em]"
        initial={false}
        animate={{ opacity: focused ? 1 : 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.15, ease: 'easeOut' }}>
        {driver.code}
      </m.text>
    </m.g>
  );
};
