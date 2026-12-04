import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { inView, useReducedMotion } from 'motion/react';
import { StandingsView } from '~/lib/season';

// The tables count as seen once their top is this far inside the screen
const SEEN_MARGIN = '0px 0px -120px 0px';
// A beat on the old order before it reshuffles
const PLAY_DELAY_MS = 400;

const subscribeNothing = () => () => undefined;
const onClient = () => false;
// React reads the server's snapshot while hydrating server HTML, and only then
const whileHydrating = () => true;

interface Autoplay {
  view: StandingsView;
  // Waiting to play the reshuffle
  armed: boolean;
  // Animated changes of view so far: arming isn't one, so it swaps without moving
  moves: number;
}

const INITIAL: Autoplay = { view: 'after', armed: false, moves: 0 };
const ARMED: Autoplay = { view: 'before', armed: true, moves: 0 };

interface Options {
  // False when there's nothing to compare with
  enabled: boolean;
}

/*
 * The championship's Before / After view, which plays itself once: the tab opens on Before and
 * switches to After shortly after the tables are seen. The server sends After, so it only arms
 * where Before can be put up unseen: before the first paint after a client navigation, or on a
 * hard load with the tables below the fold. Never with reduced motion. A choice by the user
 * cancels it, and it plays once per page instance (Next.js keeps a visited page alive but
 * hidden: one left before it played still waits).
 *
 * Returns the ref for the element around the tables, the view, `moves` (changes of view that
 * should animate) and `select`.
 */
export const useStandingsAutoplay = <T extends Element>({ enabled }: Options) => {
  const ref = useRef<T>(null);
  const decided = useRef(false);
  const reduceMotion = useReducedMotion();
  const isHydrating = useSyncExternalStore(subscribeNothing, onClient, whileHydrating);
  const [fromServer] = useState(isHydrating);
  const [{ view, armed, moves }, setAutoplay] = useState(INITIAL);

  useLayoutEffect(() => {
    // Effects run again when a hidden page is shown; whether to arm is only decided once
    if (decided.current) return;
    decided.current = true;
    const element = ref.current;
    if (!element || !enabled || reduceMotion) return;
    // Server HTML is already painted: flipping rows on screen would be a visible jump
    if (fromServer && element.getBoundingClientRect().top < window.innerHeight) return;
    setAutoplay(ARMED);
  }, [enabled, reduceMotion, fromServer]);

  useEffect(() => {
    const element = ref.current;
    if (!armed || !element) return;
    let timer: number | undefined;
    const stopWatching = inView(
      element,
      () => {
        timer = window.setTimeout(
          () => setAutoplay({ view: 'after', armed: false, moves: 1 }),
          PLAY_DELAY_MS
        );
      },
      { margin: SEEN_MARGIN }
    );
    return () => {
      stopWatching();
      window.clearTimeout(timer);
    };
  }, [armed]);

  const select = (next: StandingsView) =>
    setAutoplay(current => ({ view: next, armed: false, moves: current.moves + 1 }));

  return { ref, view, moves, select };
};
