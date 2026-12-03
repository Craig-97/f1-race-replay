import { useSyncExternalStore } from 'react';
import { getSoundSnapshot, subscribe, toggleSoundMuted } from '~/lib/preferences';

const getServerSnapshot = () => 'on' as const;

/* The saved mute setting (sound is on until the visitor mutes it), shared by every replay */
export const useSoundMuted = () => {
  const setting = useSyncExternalStore(subscribe, getSoundSnapshot, getServerSnapshot);
  return { muted: setting === 'off', toggleMuted: toggleSoundMuted };
};
