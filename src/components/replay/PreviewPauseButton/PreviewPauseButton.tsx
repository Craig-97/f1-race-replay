'use client';

import { Button, PauseIcon, PlayIcon } from '~/components/ui';
import { PREVIEW_PAUSE_ID } from '~/constants';
import { cn } from '~/lib/cn';
import { IconSwap } from '../IconSwap';

interface PreviewPauseButtonProps {
  paused: boolean;
  onToggle: () => void;
  className?: string;
}

/* Pauses and plays the landing preview. Icon only: its label says what pressing it does. */
export const PreviewPauseButton = ({ paused, onToggle, className }: PreviewPauseButtonProps) => (
  <Button
    // The intro's skip button hands its focus here
    id={PREVIEW_PAUSE_ID}
    aria-label={paused ? 'Play preview' : 'Pause preview'}
    onClick={onToggle}
    className={cn('w-11 px-0', className)}>
    <IconSwap iconKey={paused ? 'play' : 'pause'} className="size-3.5">
      {paused ? <PlayIcon /> : <PauseIcon />}
    </IconSwap>
  </Button>
);
