import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { animate, inView, useMotionValueEvent, useReducedMotion } from 'motion/react';
import { INSTANT } from '~/constants';
import { useReplayStoreApi } from '~/state/replay';
import { IntroPhase } from '../useIntroPhase';
import {
  IN_VIEW_AMOUNT,
  LOOP_FADE_IN,
  LOOP_FADE_OUT,
  LOOP_HOLD_MS,
  LOOP_LEAD,
  PREVIEW_SPEED,
  STILL_AFTER_LIGHTS_OUT
} from './constants';

const subscribeVisibility = (onChange: () => void) => {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
};
const tabShown = () => !document.hidden;
const tabShownOnServer = () => true;

const subscribeNothing = () => () => undefined;
const onClient = () => true;
// React reads the server's snapshot while hydrating server HTML, and only then
const whileHydrating = () => false;

interface Options {
  /* The visitor's choice from the pause button; null until they make one */
  paused: boolean | null;
  /* The lights-out intro, from `useIntroPhase` */
  intro: { phase: IntroPhase; lightsOut: boolean };
}

/*
 * Decides when the landing preview plays: unless paused, while it is on screen in a visible tab,
 * not between two loops, and not while the intro's lights are still on; at lights out (or when
 * the intro is skipped) it starts from lights out on the grid. Just before the excerpt ends it fades out, goes back to the grid,
 * fades in, holds and plays again. With reduced motion it opens paused on a still frame. A hidden
 * route (Activity) stops it, and a loop cut off that way is finished at once, so the preview comes
 * back opaque. Mount it beside `useReplayClock`, under `ReplayStoreProvider`.
 *
 * Returns the ref for the preview's element and whether it is paused (what the button shows).
 */
export const usePreviewPlayback = ({ paused: choice, intro }: Options) => {
  const store = useReplayStoreApi();
  const { clock, timeline } = store.getState();
  const stageRef = useRef<HTMLDivElement>(null);
  const decided = useRef(false);
  const reduceMotion = useReducedMotion();
  const tabVisible = useSyncExternalStore(subscribeVisibility, tabShown, tabShownOnServer);
  const [onScreen, setOnScreen] = useState(false);
  const [looping, setLooping] = useState(false);
  const hydrated = useSyncExternalStore(subscribeNothing, onClient, whileHydrating);
  // Reduced motion as the preview opened: switching it on later keeps the visitor's choice
  const [openedStill] = useState(() => reduceMotion === true);
  // The server can't know, so its HTML (and hydration) always shows the preview as not paused
  const paused = choice ?? (hydrated && openedStill);
  const holding = intro.phase === 'play' && !intro.lightsOut;
  const held = useRef(false);
  const running = !paused && onScreen && tabVisible && !holding && !looping;

  useLayoutEffect(() => {
    // Once per preview: showing a hidden page again leaves it where it was
    if (decided.current) return;
    decided.current = true;
    const { setSpeed, seek } = store.getState();
    setSpeed(PREVIEW_SPEED);
    if (openedStill) seek(timeline.lightsOut + STILL_AFTER_LIGHTS_OUT);
  }, [store, timeline, openedStill]);

  // Before the effect that plays, so the cars leave the grid from lights out
  useLayoutEffect(() => {
    if (holding) {
      held.current = true;
    } else if (held.current) {
      held.current = false;
      store.getState().seek(timeline.lightsOut);
    }
  }, [holding, store, timeline]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const stopWatching = inView(
      stage,
      () => {
        setOnScreen(true);
        return () => setOnScreen(false);
      },
      { amount: IN_VIEW_AMOUNT }
    );
    return () => {
      stopWatching();
      // Unknown until watched again: a new observer says nothing about an element off screen
      setOnScreen(false);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    store.getState().play();
    return () => store.getState().pause();
  }, [running, store]);

  // Only noted here: this runs inside the clock's frame, and the effects above pause it after
  useMotionValueEvent(clock, 'change', time => {
    if (time >= timeline.duration - LOOP_LEAD && store.getState().playing) setLooping(true);
  });

  useEffect(() => {
    const stage = stageRef.current;
    if (!looping || !stage) return;
    let cancelled = false;
    let done = false;
    let hold: number | undefined;
    const fade = (opacity: number) => {
      const transition = opacity === 0 ? LOOP_FADE_OUT : LOOP_FADE_IN;
      return animate(stage, { opacity }, reduceMotion ? INSTANT : transition);
    };
    let fading = fade(0);

    const run = async () => {
      await fading;
      if (cancelled) return;
      store.getState().seek(0);
      fading = fade(1);
      await fading;
      if (cancelled) return;
      hold = window.setTimeout(() => {
        done = true;
        setLooping(false);
      }, LOOP_HOLD_MS);
    };
    void run();

    return () => {
      cancelled = true;
      // Not `stop()`, which writes the opacity it reached back to the element a frame later
      fading.cancel();
      window.clearTimeout(hold);
      stage.style.removeProperty('opacity');
      if (done) return;
      store.getState().seek(0);
      setLooping(false);
    };
  }, [looping, reduceMotion, store]);

  return { stageRef, paused };
};
