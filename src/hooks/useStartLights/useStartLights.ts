import { useState } from 'react';
import { useMotionValueEvent } from 'motion/react';
import { StartLightsState, startLightsAt, startLightsTiming } from '~/lib/replay';
import { useReplayStoreApi } from '~/state/replay';

/* Everything the gantry shows, as one primitive, so React only renders when it changes */
type StateKey = 'hidden' | 'out' | `lit-${number}`;

const keyOf = ({ shown, lit, out }: StartLightsState): StateKey => {
  if (!shown) return 'hidden';
  return out ? 'out' : `lit-${lit}`;
};

const stateOf = (key: StateKey): StartLightsState => {
  if (key === 'hidden') return { shown: false, lit: 0, out: false };
  if (key === 'out') return { shown: true, lit: 0, out: true };
  return { shown: true, lit: Number(key.slice(4)), out: false };
};

/*
 * What the start-light gantry shows at the replay clock's time: hidden, `lit` columns on (0–5),
 * or `out` (all dark, about to leave). Worked out from the clock alone, so seeks, pauses and
 * restarts always land on the right state. It follows the clock's motion value and re-renders
 * only when the state changes (about 8 times per start), never per frame.
 */
export const useStartLights = (): StartLightsState => {
  const store = useReplayStoreApi();
  const { clock, timeline } = store.getState();
  const [timing] = useState(() => startLightsTiming(timeline));
  const [key, setKey] = useState(() => keyOf(startLightsAt(timing, clock.get())));

  useMotionValueEvent(clock, 'change', time => setKey(keyOf(startLightsAt(timing, time))));

  return stateOf(key);
};
