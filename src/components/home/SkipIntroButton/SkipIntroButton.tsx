'use client';

import { Button } from '~/components/ui';
import { SKIP_INTRO_ATTRIBUTE } from '~/constants';
import { useIntroPhase } from '~/hooks';

/* Ends the lights-out intro. CSS shows it only while the intro plays; afterwards it is gone. */
export const SkipIntroButton = ({ className }: { className?: string }) => {
  const { phase, skip } = useIntroPhase();
  if (phase === 'done') return null;

  return (
    <div className="intro-only">
      <div className={className}>
        <Button variant="ghost" onClick={skip} {...{ [SKIP_INTRO_ATTRIBUTE]: true }}>
          Skip intro
        </Button>
      </div>
    </div>
  );
};
