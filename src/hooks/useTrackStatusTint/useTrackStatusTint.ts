import { useEffect, useRef, useState } from 'react';
import { useMotionValueEvent } from 'motion/react';
import { FLASH_SECONDS } from '~/constants';
import { isGreenFlash, TrackStatus, trackStatusAt } from '~/lib/replay';
import { useReplayStore, useReplayStoreApi } from '~/state/replay';

const isTinted = (status: TrackStatus) => status === 'sc' || status === 'vsc' || status === 'red';

/*
 * What the track map shows for the track status: the status to tint the track with (the store's
 * own, like the status chip), and a green flash, which starts when the clock plays through a
 * change from SC, VSC or red back to green, at any speed (a frame at 60× can step the clock
 * several seconds). A seek (the store's `seekId` moved), a scrub or going backwards never
 * flashes, and a new period cancels a flash still running. `flash.id` changes with every flash.
 */
export const useTrackStatusTint = () => {
  const store = useReplayStoreApi();
  const { clock, timeline } = store.getState();
  const status = useReplayStore(s => s.tower.trackStatus);
  const [flash, setFlash] = useState({ id: 0, active: false });
  const last = useRef({
    time: clock.get(),
    status: trackStatusAt(timeline, clock.get()),
    seekId: store.getState().seekId
  });

  useMotionValueEvent(clock, 'change', time => {
    const next = trackStatusAt(timeline, time);
    const { playing, scrubbing, seekId } = store.getState();
    const { time: from, status: previous, seekId: lastSeekId } = last.current;
    last.current = { time, status: next, seekId };
    if (next === previous) return;

    const playedThrough = playing && !scrubbing && seekId === lastSeekId && time > from;
    if (playedThrough && isGreenFlash({ from: previous, to: next })) {
      setFlash(current => ({ id: current.id + 1, active: true }));
    } else if (isTinted(next)) {
      setFlash(current => (current.active ? { ...current, active: false } : current));
    }
  });

  useEffect(() => {
    if (!flash.active) return;
    const timer = setTimeout(
      () => setFlash(current => ({ ...current, active: false })),
      FLASH_SECONDS * 1000
    );
    return () => clearTimeout(timer);
  }, [flash.id, flash.active]);

  return { status, flash };
};
