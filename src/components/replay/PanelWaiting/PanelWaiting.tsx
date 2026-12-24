'use client';

import { ComponentProps, useEffect, useEffectEvent, useId } from 'react';
import { Button } from '~/components/ui';
import { ReplayPanel } from '../ReplayPanel';

type PanelWaitingProps = Omit<ComponentProps<typeof ReplayPanel>, 'headingId' | 'children'> & {
  title: string;
  failed: boolean;
  trying: boolean;
  onRetry: () => void;
};

/*
 * An open panel whose code isn't here yet, in the panel's own place. If it couldn't be loaded,
 * opening the panel asks again, and so does the button.
 */
export const PanelWaiting = ({ title, failed, trying, onRetry, ...panel }: PanelWaitingProps) => {
  const headingId = useId();
  const opened = useEffectEvent(onRetry);
  useEffect(() => opened(), []);

  return (
    <ReplayPanel {...panel} headingId={headingId}>
      <div className="flex h-full flex-col gap-3 p-3 pr-12 sm:p-4 sm:pr-12">
        <h2
          id={headingId}
          className="font-display text-lg leading-tight font-bold tracking-wide uppercase italic">
          {title}
        </h2>
        {failed ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="text-sm text-pretty text-muted">
              Couldn&rsquo;t load this panel. Check your connection.
            </p>
            {/* Only `aria-disabled` while it tries, so it keeps focus */}
            <Button aria-disabled={trying} onClick={onRetry}>
              {trying ? 'Trying again…' : 'Try again'}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted">Loading…</p>
        )}
      </div>
    </ReplayPanel>
  );
};
