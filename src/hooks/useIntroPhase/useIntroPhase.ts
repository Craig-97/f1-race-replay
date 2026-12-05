import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { useReducedMotion } from 'motion/react';
import {
  INTRO_EXIT_ANIMATION,
  INTRO_LIGHTS_OUT_ANIMATION,
  PREVIEW_PAUSE_ID,
  SKIP_INTRO_ATTRIBUTE
} from '~/constants';
import { dropIntro, endIntro, introStore } from '~/state/intro';
import { useEscapeKey } from '../useEscapeKey';

const finishIntro = () => {
  // The skip button goes with the intro: its focus moves on first, so it never drops to the page
  if (document.activeElement?.closest(`[${SKIP_INTRO_ATTRIBUTE}]`)) {
    document.getElementById(PREVIEW_PAUSE_ID)?.focus({ preventScroll: true });
  }
  endIntro();
};

/*
 * Calls `onEnd` when the named CSS animation has finished, at once if it already has (or there is
 * none to wait for). A cancelled animation counts as finished.
 */
const whenAnimationEnds = (name: string, onEnd: () => void) => {
  const animation = document
    .getAnimations?.()
    .find(candidate => (candidate as CSSAnimation).animationName === name);
  let watching = true;
  const end = () => {
    if (watching) onEnd();
  };
  void Promise.resolve(animation?.finished).then(end, end);
  return () => {
    watching = false;
  };
};

/*
 * The landing page's lights-out intro, which the server's HTML already shows as playing and CSS
 * plays from first paint. `phase` is what the markup says; it is the same on the server and while
 * hydrating. `playing` is whether the intro is really running, which it never is with reduced
 * motion (CSS shows none, and it is dropped here). `lightsOut` turns true once the lights have gone
 * out, whether that was before or after this mounted. The intro ends when the gantry has left, on
 * Escape or on `skip`.
 */
export const useIntroPhase = () => {
  const phase = useStore(introStore, state => state.phase);
  const reduceMotion = useReducedMotion() === true;
  const playing = phase === 'play' && !reduceMotion;
  const [lightsOut, setLightsOut] = useState(false);

  useEffect(() => {
    if (phase === 'play' && reduceMotion) dropIntro();
  }, [phase, reduceMotion]);

  useEffect(() => {
    if (!playing) return;
    const stopWaiting = [
      whenAnimationEnds(INTRO_LIGHTS_OUT_ANIMATION, () => setLightsOut(true)),
      whenAnimationEnds(INTRO_EXIT_ANIMATION, finishIntro)
    ];
    return () => stopWaiting.forEach(stop => stop());
  }, [playing]);

  useEscapeKey(finishIntro, { enabled: playing });

  return { phase, playing, lightsOut, skip: finishIntro };
};
