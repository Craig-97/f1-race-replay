import { useSyncExternalStore } from 'react';
import {
  getRadioAutoPlaySnapshot,
  subscribeRadioAutoPlay,
  toggleRadioAutoPlay
} from '~/lib/preferences';

const getServerSnapshot = () => 'on' as const;

/* The saved "Auto-play radio" setting (on until the visitor turns it off), for every replay */
export const useRadioAutoPlay = () => {
  const setting = useSyncExternalStore(
    subscribeRadioAutoPlay,
    getRadioAutoPlaySnapshot,
    getServerSnapshot
  );
  return { autoPlay: setting === 'on', toggleAutoPlay: toggleRadioAutoPlay };
};
