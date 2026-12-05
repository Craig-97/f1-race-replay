import { create } from 'zustand';

/* `play`: the intro runs. `done`: it ran on this page and ended. `none`: there is no intro. */
type IntroPhase = 'play' | 'done' | 'none';

interface IntroState {
  phase: IntroPhase;
  /* A playing intro ends, leaving everything in its end state */
  end: () => void;
  /* No intro any more: the next time `/` is shown it enters as on any visit */
  drop: () => void;
}

/*
 * Where the landing page's lights-out intro has got to in this browser tab. A new document starts
 * at `play`, which is also what the server renders: React reads the initial state there and while
 * hydrating. Only ever changed in the browser (effects and events), so one request on the server
 * can't leak into another.
 */
export const useIntroStore = create<IntroState>()(set => ({
  phase: 'play',
  end: () => set(s => (s.phase === 'play' ? { phase: 'done' } : s)),
  drop: () => set({ phase: 'none' })
}));
