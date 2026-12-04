import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  INTRO_EXIT_ANIMATION,
  INTRO_LIGHTS_OUT_ANIMATION,
  PREVIEW_PAUSE_ID,
  SKIP_INTRO_ATTRIBUTE
} from '~/constants';
import { useEscapeKey } from '../useEscapeKey';

export type IntroPhase = 'none' | 'play' | 'done';

const root = () => document.documentElement;

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(root(), { attributeFilter: ['data-intro'] });
  return () => observer.disconnect();
};

const readPhase = (): IntroPhase => {
  const { intro } = root().dataset;
  return intro === 'play' || intro === 'done' ? intro : 'none';
};
const serverPhase = (): IntroPhase => 'none';

/* Ends a playing intro: the CSS drops its animations, so everything is in its end state */
const finishIntro = () => {
  if (readPhase() !== 'play') return;
  // The skip button goes with the intro: its focus moves on first, so it never drops to the page
  if (document.activeElement?.closest(`[${SKIP_INTRO_ATTRIBUTE}]`)) {
    document.getElementById(PREVIEW_PAUSE_ID)?.focus({ preventScroll: true });
  }
  root().dataset.intro = 'done';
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
 * A page that is hidden (Next keeps it alive in Activity) ends its intro, since showing it again
 * would restart the CSS animations. When it is shown again the intro is forgotten, so the page
 * enters as on any visit. Both wait out React's development double-run of effects.
 */
const useEndIntroOnHide = () => {
  const visibility = useRef<'shown' | 'leaving' | 'hidden'>('shown');

  useLayoutEffect(() => {
    if (visibility.current === 'hidden' && readPhase() === 'done') delete root().dataset.intro;
    visibility.current = 'shown';
    return () => {
      visibility.current = 'leaving';
      queueMicrotask(() => {
        if (visibility.current !== 'leaving') return;
        visibility.current = 'hidden';
        finishIntro();
      });
    };
  }, []);
};

/*
 * The landing page's lights-out intro, which `IntroScript` starts by setting `data-intro` on
 * `<html>` and CSS plays from first paint. `phase` is that attribute; `lightsOut` turns true once
 * the lights have gone out, whether that was before or after this mounted. While playing, the
 * intro ends when the gantry has left, on Escape, on `skip`, or when the page is hidden.
 */
export const useIntroPhase = () => {
  const phase = useSyncExternalStore(subscribe, readPhase, serverPhase);
  const [lightsOut, setLightsOut] = useState(false);

  useEffect(() => {
    if (phase !== 'play') return;
    const stopWaiting = [
      whenAnimationEnds(INTRO_LIGHTS_OUT_ANIMATION, () => setLightsOut(true)),
      whenAnimationEnds(INTRO_EXIT_ANIMATION, finishIntro)
    ];
    return () => stopWaiting.forEach(stop => stop());
  }, [phase]);

  useEscapeKey(finishIntro, { enabled: phase === 'play' });
  useEndIntroOnHide();

  return { phase, lightsOut, skip: finishIntro };
};
