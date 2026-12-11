'use client';

import { useShallow } from 'zustand/react/shallow';
import { SegmentedControl, SegmentedOption } from '~/components/ui';
import { Speed, SPEEDS, useReplayStore } from '~/state/replay';
import { ControlsLayout } from '../ControlsLayout';
import { PlayPauseButton } from '../PlayPauseButton';
import { RaceClock } from '../RaceClock';
import { Scrubber } from '../Scrubber';

const SPEED_OPTIONS: SegmentedOption[] = SPEEDS.map(speed => ({
  value: String(speed),
  label: `${speed}×`
}));

/* The bar under the map: Play / Pause, playback speed and the scrubber, all through the store */
export const PlaybackControls = () => {
  const { speed, setSpeed } = useReplayStore(
    useShallow(s => ({ speed: s.speed, setSpeed: s.setSpeed }))
  );

  return (
    <ControlsLayout
      play={<PlayPauseButton />}
      speed={
        <SegmentedControl
          aria-label="Playback speed"
          value={String(speed)}
          onValueChange={value => setSpeed(Number(value) as Speed)}
          options={SPEED_OPTIONS}
          fullWidth
          className="min-w-0 flex-1 sm:w-80 sm:flex-none"
        />
      }
      scrubber={<Scrubber />}
      clock={<RaceClock compact />}
    />
  );
};
