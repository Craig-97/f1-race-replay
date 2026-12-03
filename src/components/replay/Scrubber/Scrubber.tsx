'use client';

import { KeyboardEvent, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { motion, useMotionValueEvent, useTransform } from 'motion/react';
import { cn } from '~/lib/cn';
import { formatRaceClock } from '~/lib/replay';
import { useReplayStore, useReplayStoreApi } from '~/state/replay';
import { scrubKey } from './scrubKeys';

/*
 * The replay's timeline: a native range slider over the whole race, drawn as a bar with a tick
 * at each of the leader's lap starts, yellow bands for Safety Car and VSC periods and red for red
 * flags. Dragging or clicking seeks (playback carries on from there); keys step 10 s, a lap, or
 * to either end. The playhead and the played part follow the clock motion value without React
 * rendering; the value text ("Lap 23 of 58, 0:41:07") follows the store's tower view.
 */
export const Scrubber = () => {
  const store = useReplayStoreApi();
  const { clock, timeline, seek, lap, time } = useReplayStore(
    useShallow(s => ({
      clock: s.clock,
      timeline: s.timeline,
      seek: s.seek,
      lap: s.tower.lap,
      time: s.tower.clock
    }))
  );
  const { duration, totalLaps, leaderLaps, trackStatus } = timeline;
  const input = useRef<HTMLInputElement>(null);
  const dragging = useRef(false);
  const played = useTransform(clock, t => t / duration);

  // The playhead, unless the pointer is holding it
  useMotionValueEvent(clock, 'change', t => {
    if (input.current && !dragging.current) input.current.value = String(t);
  });

  const startDrag = () => {
    dragging.current = true;
    const end = () => {
      dragging.current = false;
      if (input.current) input.current.value = String(clock.get());
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const action = scrubKey(event);
    if (!action) return;
    event.preventDefault();
    action(store.getState());
  };

  return (
    <div className="relative h-11 w-full min-w-0">
      {/* Inset by half the playhead, so a moment's band or tick sits under the playhead there */}
      <div aria-hidden="true" className="absolute inset-x-[3px] inset-y-0">
        <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 overflow-hidden rounded-full bg-white/10">
          <motion.div
            style={{ scaleX: played }}
            className="absolute inset-0 origin-left bg-white/25"
          />
          <svg
            viewBox={`0 0 ${duration} 1`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full">
            {leaderLaps.map(start => (
              <line
                key={start}
                x1={start}
                x2={start}
                y1={0}
                y2={1}
                vectorEffect="non-scaling-stroke"
                className="stroke-bg/50"
              />
            ))}
          </svg>
        </div>
        {/* Taller than the bar, and never thinner than 4px, so a short VSC still shows */}
        {trackStatus.map(({ from, to, kind }) => (
          <span
            key={from}
            style={{
              left: `${(from / duration) * 100}%`,
              width: `${((to - from) / duration) * 100}%`
            }}
            className={cn(
              'absolute top-1/2 h-5 min-w-1 -translate-y-1/2 rounded-xs',
              kind === 'red' ? 'bg-flag-red' : 'bg-flag-yellow'
            )}
          />
        ))}
      </div>
      <input
        ref={input}
        type="range"
        aria-label="Timeline"
        aria-valuetext={`Lap ${lap} of ${totalLaps}, ${formatRaceClock(time)}`}
        min={0}
        max={duration}
        step="any"
        defaultValue={clock.get()}
        onChange={event => seek(Number(event.currentTarget.value))}
        onPointerDown={startDrag}
        onKeyDown={onKeyDown}
        className="absolute inset-0 scrubber-input size-full rounded-md"
      />
    </div>
  );
};
