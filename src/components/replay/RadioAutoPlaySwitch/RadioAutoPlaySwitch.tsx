'use client';

import { useRadioAutoPlay } from '~/hooks';
import { FeedSwitch } from '../FeedSwitch';

/* The feed's "Auto-play radio" switch, saved and shared by every replay */
export const RadioAutoPlaySwitch = () => {
  const { autoPlay, toggleAutoPlay } = useRadioAutoPlay();

  return (
    <FeedSwitch
      label="Auto-play radio"
      note="At 1× and 2×, with sound on."
      on={autoPlay}
      onToggle={toggleAutoPlay}
    />
  );
};
