import { useEffect } from 'react';
import { createRadioPlayer } from '~/lib/audio';
import { getRadioAutoPlaySnapshot, getSoundSnapshot, subscribeSound } from '~/lib/preferences';
import { isAudibleSpeed } from '~/lib/replay';
import { ReplayState, useReplayStoreApi } from '~/state/replay';

/* A clip plays by itself: the replay runs at a speed it can be followed at, with sound on */
const mayAutoPlay = ({ playing, scrubbing, speed, radio }: ReplayState) =>
  playing &&
  !scrubbing &&
  radio === null &&
  isAudibleSpeed(speed) &&
  getSoundSnapshot() === 'on' &&
  getRadioAutoPlaySnapshot() === 'on';

/* The replay moved on in a way that leaves the clip behind */
const interrupts = (state: ReplayState, last: ReplayState) =>
  (last.playing && !state.playing) ||
  (state.scrubbing && !last.scrubbing) ||
  state.seekId !== last.seekId ||
  (state.speed !== last.speed && !isAudibleSpeed(state.speed));

/*
 * Team radio. It plays whichever clip the store names (`radio`), started by a Play button, or by
 * itself as playback reaches a clip at 1× or 2× with sound and "Auto-play radio" on (never after a
 * seek, and not over a clip still playing). Pausing, seeking, muting or a faster speed stops it.
 * It follows the store, the clock and the mute setting with subscriptions, so it never re-renders.
 * Mount it once, under `ReplayStoreProvider`.
 */
export const useTeamRadio = () => {
  const store = useReplayStoreApi();

  useEffect(() => {
    const { clock, feed } = store.getState();
    const clips = feed.filter(event => event.url !== null);
    if (clips.length === 0) return;

    const player = createRadioPlayer({
      onEnd: () => store.getState().stopRadio(),
      onError: () => store.getState().failRadio()
    });
    let previous = clock.get();
    let { seekId } = store.getState();

    const onClock = (time: number) => {
      const from = previous;
      previous = time;
      const state = store.getState();
      const sought = state.seekId !== seekId;
      seekId = state.seekId;
      if (sought || !mayAutoPlay(state)) return;
      const clip = clips.findLast(event => event.time > from && event.time <= time);
      if (clip) state.playRadio(clip.id);
    };

    const onStore = (state: ReplayState, last: ReplayState) => {
      if (state.radio !== last.radio) {
        const url = clips.find(clip => clip.id === state.radio)?.url;
        if (url) player.play(url);
        else player.stop();
      } else if (state.radio !== null && interrupts(state, last)) {
        state.stopRadio();
      }
      if (state.playing && !last.playing) player.unlock();
    };

    const onSound = () => {
      if (getSoundSnapshot() === 'off') store.getState().stopRadio();
    };

    const stopClock = clock.on('change', onClock);
    const stopStore = store.subscribe(onStore);
    const stopSound = subscribeSound(onSound);

    return () => {
      stopClock();
      stopStore();
      stopSound();
      player.close();
    };
  }, [store]);
};
