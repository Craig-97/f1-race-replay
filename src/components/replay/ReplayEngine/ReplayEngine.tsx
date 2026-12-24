'use client';

import {
  useReplayClock,
  useReplayShortcuts,
  useResetReplayOnHide,
  useStartSounds,
  useTeamRadio
} from '~/hooks';

/*
 * What a loaded replay runs, with nothing to show: the clock, the keyboard shortcuts, the start
 * sounds (a race's only), team radio, and the reset when its page is hidden. Mount it once, under
 * `ReplayStoreProvider`, once it has a store.
 */
export const ReplayEngine = ({ startSounds = true }: { startSounds?: boolean }) => {
  useReplayClock();
  useReplayShortcuts();
  useTeamRadio();
  useResetReplayOnHide();
  return startSounds ? <StartSounds /> : null;
};

const StartSounds = () => {
  useStartSounds();
  return null;
};
