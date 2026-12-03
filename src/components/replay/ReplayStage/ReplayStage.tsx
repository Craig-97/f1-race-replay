'use client';

import { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReplayStoreReady } from '~/state/replay';
import { ControlsSkeleton } from '../ControlsSkeleton';
import { PlaybackControls } from '../PlaybackControls';
import { ReplayEngine } from '../ReplayEngine';
import { ReplayLayout } from '../ReplayLayout';
import { ReplayMap } from '../ReplayMap';
import { ReplayStatus } from '../ReplayStatus';
import { StatusSkeleton } from '../StatusSkeleton';
import { TimingTower } from '../TimingTower';
import { TowerSkeleton } from '../TowerSkeleton';

interface ReplayStageProps {
  header: ReactNode;
  raceName: string;
  /* The map panel's content until the replay's store is ready */
  loader?: ReactNode;
  /* The timeline couldn't be loaded: the placeholders around the loader stop shimmering */
  failed?: boolean;
}

/*
 * The replay screen, before and after its timeline arrives. There is one `ReplayLayout` for
 * both, and only what is inside its slots swaps, so the header and the keyboard shortcuts stay
 * mounted (no second entrance; focus and the open disclosure are kept). The loader fades out
 * before the map comes in.
 */
export const ReplayStage = ({ header, raceName, loader, failed }: ReplayStageProps) => {
  const ready = useReplayStoreReady();

  return (
    <div className="contents" data-still={failed || undefined}>
      <ReplayLayout
        header={header}
        status={ready ? <ReplayStatus /> : <StatusSkeleton />}
        map={
          <AnimatePresence mode="wait" initial={false}>
            {ready ? (
              <ReplayMap key="map" raceName={raceName} />
            ) : (
              <motion.div
                key="loader"
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="w-full lg:h-full">
                {loader}
              </motion.div>
            )}
          </AnimatePresence>
        }
        controls={ready ? <PlaybackControls /> : <ControlsSkeleton />}
        tower={ready ? <TimingTower /> : <TowerSkeleton />}
      />
      {ready ? <ReplayEngine /> : null}
    </div>
  );
};
