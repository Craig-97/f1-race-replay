'use client';

import { useReplayClock, useReplayShortcuts, useResetReplayOnHide } from '~/hooks';

/*
 * What a loaded replay runs, with nothing to show: the clock, the keyboard shortcuts, and the
 * reset when its page is hidden. Mount it once, under `ReplayStoreProvider`, once it has a store.
 */
export const ReplayEngine = () => {
  useReplayClock();
  useReplayShortcuts();
  useResetReplayOnHide();
  return null;
};
