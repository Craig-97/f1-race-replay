'use client';

import { useShallow } from 'zustand/react/shallow';
import { PlayIcon } from '~/components/ui';
import { cn } from '~/lib/cn';
import { FeedEvent } from '~/lib/replay';
import { useReplayStore } from '~/state/replay';
import { RadioBars } from '../RadioBars';

/*
 * Play / Stop for one team radio clip (the store plays one at a time), with moving bars while it
 * plays. A clip that wouldn't play says so in place.
 */
export const RadioButton = ({ event, className }: { event: FeedEvent; className?: string }) => {
  const { playing, failed, playRadio, stopRadio } = useReplayStore(
    useShallow(s => ({
      playing: s.radio === event.id,
      failed: s.radioFailed === event.id,
      playRadio: s.playRadio,
      stopRadio: s.stopRadio
    }))
  );

  return (
    <span className={cn('flex items-center gap-2', className)}>
      {failed ? (
        <span role="status" className="text-xs text-muted">
          Couldn&rsquo;t play it
        </span>
      ) : null}
      <button
        type="button"
        aria-label={`${playing ? 'Stop' : 'Play'} ${event.text} radio`}
        onClick={() => (playing ? stopRadio() : playRadio(event.id))}
        // 36px with a 44px tap area around it (the pseudo-element)
        className="relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-line-strong bg-row px-3 font-display text-xs font-semibold tracking-wide uppercase transition-colors duration-150 ease-snap before:absolute before:-inset-1 hover:bg-panel-hover">
        {playing ? <RadioBars /> : <PlayIcon className="size-3" />}
        {playing ? 'Stop' : 'Play'}
      </button>
    </span>
  );
};
