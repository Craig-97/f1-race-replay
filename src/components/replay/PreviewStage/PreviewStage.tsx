'use client';

import { ReactNode, useState } from 'react';
import { useIntroPhase, usePreviewPlayback, useReplayClock } from '~/hooks';
import { useReplayStore } from '~/state/replay';
import { ApproximateNote } from '../ApproximateNote';
import { LapCounter } from '../LapCounter';
import { PreviewPauseButton } from '../PreviewPauseButton';
import { PreviewTower } from '../PreviewTower';
import { RaceClock } from '../RaceClock';
import { TrackMap } from '../TrackMap';
import {
  BODY_CLASS,
  MAP_BOX_CLASS,
  MAP_CLASS,
  MAP_COLUMN_CLASS,
  PAUSE_CLASS,
  STAGE_CLASS,
  STATUS_CLASS,
  TOWER_CLASS
} from './constants';

interface PreviewStageProps {
  raceName: string;
  year: number;
  /* Drawn over the map: the intro's gantry, from the server */
  overlay?: ReactNode;
}

/*
 * The landing preview's screen: lap and race clock, the track map with its pause button, and the
 * top five. It runs the preview's clock, so mount it once under `ReplayStoreProvider`.
 */
export const PreviewStage = ({ raceName, year, overlay }: PreviewStageProps) => {
  // The visitor's own choice from the pause button, none until they press it
  const [choice, setChoice] = useState<boolean | null>(null);
  useReplayClock();
  const intro = useIntroPhase();
  const { stageRef, paused } = usePreviewPlayback({ paused: choice, intro });
  const approximate = useReplayStore(s => s.timeline.positionQuality === 'approximate');

  return (
    <div ref={stageRef} className={STAGE_CLASS}>
      <p className="sr-only">
        Preview of the opening lap of the {year} {raceName}
      </p>
      <div className={STATUS_CLASS}>
        <LapCounter />
        {/* Makes way for the skip button while the intro plays */}
        <RaceClock className="intro-hidden" />
      </div>
      <div className={BODY_CLASS}>
        <div className={MAP_COLUMN_CLASS}>
          <div className={MAP_BOX_CLASS}>
            <TrackMap raceName={raceName} className={MAP_CLASS} />
            <PreviewPauseButton
              paused={paused}
              onToggle={() => setChoice(!paused)}
              className={PAUSE_CLASS}
            />
            {overlay}
          </div>
          {approximate ? <ApproximateNote /> : null}
        </div>
        <PreviewTower className={TOWER_CLASS} />
      </div>
    </div>
  );
};
