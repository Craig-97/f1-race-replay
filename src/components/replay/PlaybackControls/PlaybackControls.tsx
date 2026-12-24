'use client';

import { ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { SegmentedControl, SegmentedOption } from '~/components/ui';
import { Speed, SPEEDS, useReplayStore } from '~/state/replay';
import { ControlsLayout } from '../ControlsLayout';
import { MomentButtons } from '../MomentButtons';
import { PlayPauseButton } from '../PlayPauseButton';
import { RaceClock } from '../RaceClock';
import { Scrubber } from '../Scrubber';

const SPEED_OPTIONS: SegmentedOption[] = SPEEDS.map(speed => ({
  value: String(speed),
  label: `${speed}×`
}));

interface PlaybackControlsProps {
  /* The race clock by default */
  clock?: ReactNode;
  /* Drawn over the scrubber's bar */
  marks?: ReactNode;
}

/* The bar under the map: Play / Pause, playback speed, the scrubber and the key
 * moments, all through the store */
export const PlaybackControls = ({ clock, marks }: PlaybackControlsProps) => {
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
          className="min-w-0 flex-1 sm:w-80 sm:flex-none @3xl:w-64"
        />
      }
      scrubber={<Scrubber marks={marks} />}
      moments={<MomentButtons />}
      clock={clock ?? <RaceClock compact />}
    />
  );
};
