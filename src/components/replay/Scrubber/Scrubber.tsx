'use client';

import { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { m, useTransform } from 'motion/react';
import { cn } from '~/lib/cn';
import { useReplayStore, useReplayStoreApi } from '~/state/replay';
import { scrubKey } from './scrubKeys';

interface ScrubberProps {
  /* What the kind of session adds over the bar */
  marks?: ReactNode;
}

/*
 * The replay's timeline: a native range slider over the whole race, drawn as a bar with a tick
 * at each of the leader's lap starts (or each part of qualifying), yellow bands for Safety Car and VSC periods and red for red
 * flags, and marks above it for the key moments. Dragging or clicking seeks (playback carries on from there once the pointer lets go);
 * keys step 10 s, a lap, or to either end. The drawn playhead and played part follow the clock
 * motion value without React rendering. The slider's own value and value text ("Lap 23 of 58,
 * 0:41:07") hold still during playback, or a screen reader on it would never stop talking: they
 * update on a seek and on pause (the store's `reported` moment).
 */
export const Scrubber = ({ marks }: ScrubberProps) => {
  const store = useReplayStoreApi();
  const { clock, timeline, seek, grab, release, reported } = useReplayStore(
    useShallow(s => ({
      clock: s.clock,
      timeline: s.timeline,
      seek: s.seek,
      grab: s.grab,
      release: s.release,
      reported: s.reported
    }))
  );
  const { duration, trackStatus } = timeline;
  const ticks = useReplayStore(s => s.stops);
  const moments = useReplayStore(s => s.moments);
  const played = useTransform(clock, t => t / duration);
  // A share of the playhead layer's own width, which is the track's
  const playhead = useTransform(clock, t => `${(t / duration) * 100}%`);

  // The clock waits while the pointer holds the slider. A release the page never hears about
  // (a context menu or another window taking the pointer) must still let go.
  const startDrag = (event: PointerEvent) => {
    // Ctrl + click opens the context menu on macOS
    if (event.button !== 0 || event.ctrlKey) return;
    grab();
    const releases = ['pointerup', 'pointercancel', 'contextmenu', 'blur'] as const;
    const end = () => {
      release();
      for (const type of releases) window.removeEventListener(type, end);
    };
    for (const type of releases) window.addEventListener(type, end);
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
          <m.div style={{ scaleX: played }} className="absolute inset-0 origin-left bg-white/25" />
          <svg
            viewBox={`0 0 ${duration} 1`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full">
            {ticks.map(start => (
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
        {/* Taller than the bar and the playhead, and never thinner than 4px, so a short VSC
            still shows with the playhead on it */}
        {trackStatus.map(({ from, to, kind }) => (
          <span
            key={from}
            style={{
              left: `${(from / duration) * 100}%`,
              width: `${((to - from) / duration) * 100}%`
            }}
            className={cn(
              'absolute top-1/2 h-7 min-w-1 -translate-y-1/2 rounded-xs',
              kind === 'red' ? 'bg-flag-red' : 'bg-flag-yellow'
            )}
          />
        ))}
        {moments.map(({ time }) => (
          <span
            key={time}
            data-moment
            style={{ left: `${(time / duration) * 100}%` }}
            className="absolute top-0 h-1.5 w-0.5 -translate-x-1/2 rounded-full bg-muted"
          />
        ))}
        {marks}
        {/*
         * The playhead, drawn here rather than as the input's thumb, which holds still during
         * playback. Its layer slides across the track, so it is clipped (5px wider each side,
         * for the playhead at either end) or it would make the page scroll sideways.
         */}
        <div className="absolute -inset-x-[5px] inset-y-0 overflow-hidden">
          <div className="absolute inset-x-[5px] inset-y-0">
            <m.div data-playhead style={{ x: playhead }} className="absolute inset-0">
              <span className="absolute top-1/2 -left-[3px] h-[1.125rem] w-1.5 -translate-y-1/2 rounded-full bg-text shadow-[0_0_0_2px_var(--color-bg)]" />
            </m.div>
          </div>
        </div>
      </div>
      <input
        type="range"
        aria-label="Timeline"
        aria-valuetext={reported.text}
        min={0}
        max={duration}
        step="any"
        value={reported.time}
        onChange={event => seek(Number(event.currentTarget.value))}
        onPointerDown={startDrag}
        onKeyDown={onKeyDown}
        className="absolute inset-0 scrubber-input size-full rounded-md"
      />
    </div>
  );
};
