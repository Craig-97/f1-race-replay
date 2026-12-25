import { useEffect } from 'react';
import { createStartAudio, crowdOffsetAt } from '~/lib/audio';
import { getSoundSnapshot, ChangeSource, subscribeSound } from '~/lib/preferences';
import { isAudibleSpeed, revLevelAt, startCues, startLightsTiming } from '~/lib/replay';
import { ReplayState, useReplayStoreApi } from '~/state/replay';

/*
 * The start sounds: a beep per light, an engine rev building to lights out, the launch, and a crowd
 * that swells under them, peaks at lights out and dies away.
 * Audible only when sound is on, at 1× or 2×, while playing and not scrubbing. It follows the
 * store, the clock and the saved mute setting with subscriptions, never React state, so it never
 * re-renders. The audio context is made inside the Play press or the unmute (see `unlock`), and
 * closed on unmount. Beeps and the launch fire only when the clock plays through them, never
 * after a seek; the crowd picks up wherever the replay is. Mount it once, under `ReplayStoreProvider`.
 */
export const useStartSounds = () => {
  const store = useReplayStoreApi();

  useEffect(() => {
    const { clock, timeline } = store.getState();
    const timing = startLightsTiming(timeline);
    const audio = createStartAudio();
    let muted = getSoundSnapshot() === 'off';
    let previous = clock.get();
    let { seekId } = store.getState();
    /* The start is over and the context is suspended while the replay plays on */
    let idle = false;
    audio.setMuted(muted);

    const audible = ({ playing, scrubbing, speed }: ReplayState) =>
      !muted && playing && !scrubbing && isAudibleSpeed(speed);

    const followRev = () => {
      audio.setRev(revLevelAt(timing, clock.get()), audible(store.getState()));
    };

    /* Where the crowd's recording should be now; null while it shouldn't be heard, or can't be */
    const crowdOffset = () => {
      const state = store.getState();
      if (!audible(state) || !audio.crowdReady()) return null;
      return crowdOffsetAt(clock.get(), { lightsOut: timing.lightsOut, speed: state.speed });
    };

    const followCrowd = () => audio.setCrowd(crowdOffset());

    /* Only for a start still to come that will be heard, from a Play press, a seek or an unmute */
    const loadCrowd = () => {
      if (clock.get() < timing.lightsOut && audible(store.getState())) audio.loadCrowd();
    };

    /* Out from where it was: it comes back in, if it still should, at the next frame */
    const restartCrowd = () => {
      audio.setCrowd(null);
      loadCrowd();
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
      const { playing, seekId: latest } = store.getState();
      if (latest === seekId) followCrowd();
      else restartCrowd();
      seekId = latest;

      // Nothing more to play once the gantry has left and the crowd is quiet, so stop the audio
      // processing
      const over = time >= timing.leave && crowdOffset() === null;
      if (playing && !idle && over) {
        idle = true;
        audio.suspend();
      } else if (idle && !over) {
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
        restartCrowd();
      }
    };

    const onPreference = (source?: ChangeSource) => {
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
      restartCrowd();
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
