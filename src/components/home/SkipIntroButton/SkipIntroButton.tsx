'use client';

import { Button } from '~/components/ui';
import { SKIP_INTRO_ATTRIBUTE } from '~/constants';
import { finishIntro } from '~/hooks';
import { cn } from '~/lib/cn';
import { useIntroStore } from '~/state/intro';

/*
 * Ends the lights-out intro, and is gone when there is none to end. CSS shows it only while the
 * intro plays, and puts it away by itself if the script that would remove it never runs.
 */
export const SkipIntroButton = ({ className }: { className?: string }) => {
  const phase = useIntroStore(s => s.phase);
  if (phase !== 'play') return null;

  return (
    <div className="intro-only">
      <div className={cn(className, 'intro-skip')}>
        <Button variant="ghost" onClick={finishIntro} {...{ [SKIP_INTRO_ATTRIBUTE]: true }}>
          Skip intro
        </Button>
      </div>
    </div>
  );
};
