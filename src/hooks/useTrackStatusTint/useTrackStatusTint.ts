import { useEffect, useRef, useState } from 'react';
import { useMotionValueEvent } from 'motion/react';
import { isGreenFlash, TrackStatus, trackStatusAt } from '~/lib/replay';
import { useReplayStore, useReplayStoreApi } from '~/state/replay';

/* How long the green flash lasts, in real time */
const FLASH_MS = 1100;

/* The longest clock step that counts as playing through a change (a frame at 2×), not a seek */
const MAX_PLAYBACK_STEP = 1;

const isTinted = (status: TrackStatus) => status === 'sc' || status === 'vsc' || status === 'red';

/*
 * What the track map shows for the track status: the status to tint the track with (the store's
 * own, like the status chip), and a green flash, which starts when the clock plays through a
 * change from SC, VSC or red back to green. A seek, a scrub or a jump out of a period never
 * flashes, and a new period cancels a flash still running. `flash.id` changes with every flash.
 */
export const useTrackStatusTint = () => {
  const store = useReplayStoreApi();
  const { clock, timeline } = store.getState();
  const status = useReplayStore(s => s.tower.trackStatus);
  const [flash, setFlash] = useState({ id: 0, active: false });
  const last = useRef({ time: clock.get(), status: trackStatusAt(timeline, clock.get()) });

  useMotionValueEvent(clock, 'change', time => {
    const next = trackStatusAt(timeline, time);
    const { time: from, status: previous } = last.current;
    last.current = { time, status: next };
    if (next === previous) return;

    const { playing, scrubbing } = store.getState();
    const step = time - from;
    const playedThrough = playing && !scrubbing && step > 0 && step <= MAX_PLAYBACK_STEP;
    if (playedThrough && isGreenFlash({ from: previous, to: next })) {
      setFlash(current => ({ id: current.id + 1, active: true }));
    } else if (isTinted(next)) {
      setFlash(current => (current.active ? { ...current, active: false } : current));
    }
  });

  useEffect(() => {
    if (!flash.active) return;
    const timer = setTimeout(() => setFlash(current => ({ ...current, active: false })), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash.id, flash.active]);

  return { status, flash };
};
