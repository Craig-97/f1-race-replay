'use client';

import { ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { SessionKind } from '~/lib/replay';
import { useReplayStoreReady } from '~/state/replay';
import { ControlsSkeleton } from '../ControlsSkeleton';
import { PlaybackControls } from '../PlaybackControls';
import { RaceStatus } from '../RaceStatus';
import { RaceStatusSkeleton } from '../RaceStatusSkeleton';
import { ReplayEngine } from '../ReplayEngine';
import { DriverPanel, FeedPanel } from '../ReplayExtras';
import { ReplayLayout } from '../ReplayLayout';
import { ReplayMap } from '../ReplayMap';
import { TimingTower } from '../TimingTower';
import { TowerSkeleton } from '../TowerSkeleton';

/* A qualifying session's (`~/components/qualifyingReplay`) */
export interface SessionParts {
  session: SessionKind;
  /* In place of the lap counter */
  counter: ReactNode;
  tower: ReactNode;
  /* In place of the race clock */
  clock: ReactNode;
  /* Over the scrubber's bar */
  marks: ReactNode;
}

interface ReplayStageProps {
  header: ReactNode;
  raceName: string;
  /* The map panel's content until the replay's store is ready */
  loader?: ReactNode;
  /* The timeline couldn't be loaded: the placeholders around the loader stop shimmering */
  failed?: boolean;
  /* What a session that isn't a race shows in place of the race's own parts */
  parts?: SessionParts;
}

/*
 * The replay screen, before and after its timeline arrives. There is one `ReplayLayout` for
 * both, and only what is inside its slots swaps, so the header and the keyboard shortcuts stay
 * mounted (no second entrance; focus and the open disclosure are kept). The loader fades out
 * before the map comes in.
 */
export const ReplayStage = ({ header, raceName, loader, failed, parts }: ReplayStageProps) => {
  const ready = useReplayStoreReady();

  return (
    <div className="contents" data-still={failed || undefined}>
      <ReplayLayout
        header={header}
        statusBar={
          ready ? (
            <RaceStatus variant="bar" counter={parts?.counter} />
          ) : (
            <RaceStatusSkeleton variant="bar" />
          )
        }
        towerHeader={
          ready ? (
            <RaceStatus variant="tower" counter={parts?.counter} />
          ) : (
            <RaceStatusSkeleton variant="tower" />
          )
        }
        map={
          <AnimatePresence mode="wait" initial={false}>
            {ready ? (
              <ReplayMap key="map" raceName={raceName} startLights={!parts} />
            ) : (
              <m.div
                key="loader"
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="w-full lg:h-full">
                {loader}
              </m.div>
            )}
          </AnimatePresence>
        }
        panel={
          ready ? (
            <>
              <DriverPanel />
              <FeedPanel />
            </>
          ) : null
        }
        controls={
          ready ? (
            <PlaybackControls clock={parts?.clock} marks={parts?.marks} />
          ) : (
            <ControlsSkeleton />
          )
        }
        tower={
          ready ? (parts?.tower ?? <TimingTower />) : <TowerSkeleton qualifying={Boolean(parts)} />
        }
        qualifying={Boolean(parts)}
      />
      {ready ? <ReplayEngine startSounds={!parts} /> : null}
    </div>
  );
};
