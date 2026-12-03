import { useEffect } from 'react';
import { towerAt } from '~/lib/replay';
import { ReplayState, useReplayStoreApi } from '~/state/replay';

/* Wall-clock ms between tower refreshes while playing */
const TOWER_INTERVAL = 250;

/* Wall-clock ms a single frame may advance the replay by (after a stall or a debugger pause) */
const MAX_FRAME = 250;

/*
 * Runs the replay: while the store says `playing` (and the scrubber isn't held), one
 * animation-frame loop moves the store's clock motion value on by the frame's time × `speed`,
 * and 4 times a second hands the tower's new view to `syncTower`. It never re-renders: it reads the store with `getState` and `subscribe`.
 * Playback pauses when the tab is hidden and stops at the end. Mount it once, under
 * `ReplayStoreProvider`.
 */
export const useReplayClock = () => {
  const store = useReplayStoreApi();

  useEffect(() => {
    const { clock, timeline } = store.getState();
    let frame: number | undefined;
    let lastFrame = 0;
    let lastSync = 0;

    const tick = (now: number) => {
      const { speed, syncTower, finish } = store.getState();
      const elapsed = Math.min(Math.max(now - lastFrame, 0), MAX_FRAME);
      lastFrame = now;
      const time = Math.min(clock.get() + (elapsed / 1000) * speed, timeline.duration);
      clock.set(time);
      if (time >= timeline.duration) {
        frame = undefined;
        finish();
        return;
      }
      if (now - lastSync >= TOWER_INTERVAL) {
        lastSync = now;
        syncTower(towerAt(timeline, time));
      }
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame !== undefined) return;
      lastFrame = performance.now();
      lastSync = lastFrame;
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
    };

    const follow = ({ playing, scrubbing }: ReplayState) =>
      playing && !scrubbing ? start() : stop();

    const onVisibility = () => {
      if (document.hidden) store.getState().pause();
    };

    follow(store.getState());
    const unsubscribe = store.subscribe((s, previous) => {
      if (s.playing !== previous.playing || s.scrubbing !== previous.scrubbing) follow(s);
    });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [store]);
};
