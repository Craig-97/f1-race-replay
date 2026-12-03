'use client';

import { motion } from 'motion/react';
import { Button, CircuitOutline } from '~/components/ui';
import { ReplayTimelinePhase, useElapsedSeconds, useOutlineDrawLoop } from '~/hooks';
import { cn } from '~/lib/cn';
import { ReplayErrorKind } from '~/lib/replay/query';
import { CircuitOutline as CircuitShape } from '~/lib/track';
import { loaderCopy } from './loaderCopy';
import { LOADER_FRAME } from './loaderFrame';

interface ReplayLoaderProps {
  phase: Exclude<ReplayTimelinePhase, 'ready'>;
  errorKind?: ReplayErrorKind;
  onRetry: () => void;
  /* The circuit from circuits.json; undefined for a venue not in it yet */
  outline?: CircuitShape;
}

const MESSAGE = 'flex max-w-md flex-col items-center gap-2';

/*
 * The map's place while the timeline loads: the circuit drawing itself in a loop with what is
 * happening (a first build takes up to a minute), the retry notice, or the failure with
 * Try again. Every state fits the same frame.
 */
export const ReplayLoader = ({ phase, errorKind, onRetry, outline }: ReplayLoaderProps) => {
  const { draw, opacity } = useOutlineDrawLoop();
  const seconds = useElapsedSeconds(phase);
  const { title, detail, step } = loaderCopy({ phase, errorKind, seconds });
  const failed = phase === 'error';
  const message = (
    <>
      <p className="font-display text-xl font-semibold text-pretty uppercase italic">{title}</p>
      {detail ? <p className="text-pretty text-muted">{detail}</p> : null}
      {step ? <p className="text-sm text-pretty text-faint">{step}</p> : null}
    </>
  );

  return (
    <div
      className={cn(
        LOADER_FRAME,
        'flex flex-col items-center justify-center gap-4 text-center sm:gap-6'
      )}>
      {outline && !failed ? (
        <motion.div style={{ opacity }} className="h-20 w-full max-w-md sm:h-48 lg:h-64">
          <CircuitOutline outline={outline} progress={draw} className="size-full" />
        </motion.div>
      ) : null}
      {/* Two elements, not one changing role: an alert is announced when it is inserted */}
      {failed ? (
        <div key="alert" role="alert" className={MESSAGE}>
          {message}
        </div>
      ) : (
        <div key="status" role="status" className={MESSAGE}>
          {message}
        </div>
      )}
      {failed ? (
        <Button variant="primary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
};
