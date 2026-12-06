'use client';

import { useShallow } from 'zustand/react/shallow';
import { Button, PauseIcon, PlayIcon, RestartIcon } from '~/components/ui';
import { cn } from '~/lib/cn';
import { useReplayStore } from '~/state/replay';
import { IconSwap } from '../IconSwap';

const STATES = {
  play: { label: 'Play', icon: <PlayIcon /> },
  pause: { label: 'Pause', icon: <PauseIcon /> },
  restart: { label: 'Replay from start', icon: <RestartIcon /> }
} as const;

const stateFor = ({ playing, ended }: { playing: boolean; ended: boolean }) => {
  if (playing) return 'pause';
  return ended ? 'restart' : 'play';
};

/*
 * Play / Pause, and "Replay from start" once the race has ended. The icons cross-fade and grow
 * into place as it swaps. Icon only on phones, with the label for screen readers.
 */
export const PlayPauseButton = ({ className }: { className?: string }) => {
  const { playing, ended, toggle, playButtonRef } = useReplayStore(
    useShallow(s => ({
      playing: s.playing,
      ended: s.ended,
      toggle: s.toggle,
      playButtonRef: s.playButtonRef
    }))
  );
  const state = stateFor({ playing, ended });
  const { label, icon } = STATES[state];

  return (
    <Button
      ref={playButtonRef}
      variant="primary"
      onClick={toggle}
      className={cn('w-11 shrink-0 px-0 sm:w-auto sm:min-w-32 sm:px-5', className)}>
      <IconSwap iconKey={state} className="size-3.5">
        {icon}
      </IconSwap>
      <span className="max-sm:sr-only">{label}</span>
    </Button>
  );
};
