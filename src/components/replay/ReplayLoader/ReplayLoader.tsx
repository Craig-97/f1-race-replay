'use client';

import { motion } from 'motion/react';
import { Button, CircuitOutline } from '~/components/ui';
import { ReplayTimelinePhase, useElapsedSeconds, useOutlineDrawLoop } from '~/hooks';
import { ReplayErrorKind } from '~/lib/replay/query';
import { CircuitOutline as CircuitShape } from '~/lib/track';
import { loaderCopy } from './loaderCopy';

interface ReplayLoaderProps {
  phase: Exclude<ReplayTimelinePhase, 'ready'>;
  errorKind?: ReplayErrorKind;
  onRetry: () => void;
  /* The circuit from circuits.json; undefined for a venue not in it yet */
  outline?: CircuitShape;
}

/*
 * The map's place while the timeline loads: the circuit drawing itself in a loop with what is
 * happening (a first build takes up to a minute), the retry notice, or the failure with
 * Try again.
 */
export const ReplayLoader = ({ phase, errorKind, onRetry, outline }: ReplayLoaderProps) => {
  const { draw, opacity } = useOutlineDrawLoop();
  const seconds = useElapsedSeconds(phase);
  const { title, detail, step } = loaderCopy({ phase, errorKind, seconds });
  const failed = phase === 'error';

  return (
    <div className="flex w-full flex-col items-center gap-6 py-6 text-center lg:h-full lg:justify-center">
      {outline && !failed ? (
        <motion.div style={{ opacity }} className="h-40 w-full max-w-md sm:h-56 lg:h-64">
          <CircuitOutline outline={outline} progress={draw} className="size-full" />
        </motion.div>
      ) : null}
      <div role={failed ? 'alert' : 'status'} className="flex max-w-md flex-col items-center gap-2">
        <p className="font-display text-xl font-semibold text-pretty uppercase italic">{title}</p>
        {detail ? <p className="text-pretty text-muted">{detail}</p> : null}
        {step ? <p className="text-sm text-pretty text-faint">{step}</p> : null}
      </div>
      {failed ? (
        <Button variant="primary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
};
