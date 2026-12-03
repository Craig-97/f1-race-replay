'use client';

import { useReplayClock, useReplayShortcuts, useResetReplayOnHide, useStartSounds } from '~/hooks';

/*
 * What a loaded replay runs, with nothing to show: the clock, the keyboard shortcuts, the start
 * sounds, and the reset when its page is hidden. Mount it once, under `ReplayStoreProvider`, once
 * it has a store.
 */
export const ReplayEngine = () => {
  useReplayClock();
  useReplayShortcuts();
  useStartSounds();
  useResetReplayOnHide();
  return null;
};
