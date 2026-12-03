import { useEffect } from 'react';
import { createStartAudio } from '~/lib/audio';
import { getSoundSnapshot, SoundChangeSource, subscribeSound } from '~/lib/preferences';
import { revLevelAt, startCues, startLightsTiming } from '~/lib/replay';
import { ReplayState, useReplayStoreApi } from '~/state/replay';

/* Start sounds play only at these speeds */
const AUDIBLE_SPEEDS: readonly number[] = [1, 2];

/*
 * The start sounds: a beep per light, an engine rev building to lights out, and the launch.
 * Audible only when sound is on, at 1× or 2×, while playing and not scrubbing. It follows the
 * store, the clock and the saved mute setting with subscriptions, never React state, so it never
 * re-renders. The audio context is made inside the Play press or the unmute (see `unlock`), and
 * closed on unmount. Beeps and the launch fire only when the clock plays through them, never
 * after a seek. Mount it once, under `ReplayStoreProvider`.
 */
export const useStartSounds = () => {
  const store = useReplayStoreApi();

  useEffect(() => {
    const { clock, timeline } = store.getState();
    const timing = startLightsTiming(timeline);
    const audio = createStartAudio();
    let muted = getSoundSnapshot() === 'off';
    let previous = clock.get();
    /* The start is over and the context is suspended while the replay plays on */
    let idle = false;
    audio.setMuted(muted);

    const audible = ({ playing, scrubbing, speed }: ReplayState) =>
      !muted && playing && !scrubbing && AUDIBLE_SPEEDS.includes(speed);

    const followRev = () => {
      audio.setRev(revLevelAt(timing, clock.get()), audible(store.getState()));
    };

    const onClock = (time: number) => {
      const cues = startCues(timing, { from: previous, to: time });
      previous = time;
      if (audible(store.getState())) {
        for (const cue of cues) {
          if (cue === 'beep') audio.beep();
          else audio.launch();
        }
      }
      followRev();

      // Nothing more to play once the gantry has left, so stop the audio processing
      const playing = store.getState().playing;
      if (playing && !idle && time >= timing.leave) {
        idle = true;
        audio.suspend();
      } else if (idle && time < timing.leave) {
        idle = false;
        if (playing) audio.unlock();
      }
    };

    const onStore = (state: ReplayState, last: ReplayState) => {
      if (state.playing && !last.playing) {
        idle = false;
        audio.unlock();
      }
      if (!state.playing && last.playing) audio.suspend();
      if (
        state.playing !== last.playing ||
        state.scrubbing !== last.scrubbing ||
        state.speed !== last.speed
      ) {
        followRev();
      }
    };

    const onPreference = (source?: SoundChangeSource) => {
      const next = getSoundSnapshot() === 'off';
      if (next === muted) return;
      muted = next;
      audio.setMuted(muted);
      /* Only an unmute from this document is a user gesture; another tab's isn't */
      if (!muted && source === 'local') {
        audio.unlock();
        if (!store.getState().playing || idle) audio.suspend();
      }
      followRev();
    };

    const stopClock = clock.on('change', onClock);
    const stopStore = store.subscribe(onStore);
    const stopPreference = subscribeSound(onPreference);

    return () => {
      stopClock();
      stopStore();
      stopPreference();
      audio.close();
    };
  }, [store]);
};
