'use client';

import { ReactNode } from 'react';
import { useReplayClock, useReplayShortcuts, useResetReplayOnHide } from '~/hooks';
import { useReplayStore } from '~/state/replay';
import { PlaybackControls } from '../PlaybackControls';
import { PlayOverlay } from '../PlayOverlay';
import { ReplayLayout } from '../ReplayLayout';
import { ReplayStatus } from '../ReplayStatus';
import { TimingTower } from '../TimingTower';
import { TrackMap } from '../TrackMap';

interface ReplayStageProps {
  header: ReactNode;
  raceName: string;
}

/*
 * The loaded replay: runs the clock and the keyboard shortcuts, resets when its page is hidden,
 * and lays out the status, map, controls and tower
 */
export const ReplayStage = ({ header, raceName }: ReplayStageProps) => {
  useReplayClock();
  useReplayShortcuts();
  useResetReplayOnHide();
  const approximate = useReplayStore(s => s.timeline.positionQuality === 'approximate');

  return (
    <ReplayLayout
      header={header}
      status={<ReplayStatus />}
      map={
        <>
          <TrackMap raceName={raceName} />
          {approximate ? (
            <p className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] rounded-md bg-bg/80 px-3 py-2 text-sm text-pretty text-muted">
              Approximate positions: this race&rsquo;s tracking data is limited.
            </p>
          ) : null}
          <PlayOverlay />
        </>
      }
      controls={<PlaybackControls />}
      tower={<TimingTower />}
    />
  );
};
