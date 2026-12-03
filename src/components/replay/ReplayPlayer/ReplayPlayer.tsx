'use client';

import { ReactNode } from 'react';
import { useReplayTimeline } from '~/hooks';
import { CircuitOutline } from '~/lib/track';
import { ReplayStoreProvider } from '~/state/replay';
import { ControlsSkeleton } from '../ControlsSkeleton';
import { ReplayLayout } from '../ReplayLayout';
import { ReplayLoader } from '../ReplayLoader';
import { ReplayStage } from '../ReplayStage';
import { StatusSkeleton } from '../StatusSkeleton';
import { TowerSkeleton } from '../TowerSkeleton';

interface ReplayPlayerProps {
  sessionKey: number;
  raceName: string;
  /* The top bar, rendered on the server */
  header: ReactNode;
  /* For the loader; undefined for a circuit not in circuits.json yet */
  outline?: CircuitOutline;
}

/*
 * Loads the race's timeline from our route handler, then plays it. The player's state is per
 * race: the store provider is keyed by session key, so another race starts fresh.
 */
export const ReplayPlayer = ({ sessionKey, raceName, header, outline }: ReplayPlayerProps) => {
  const { timeline, phase, errorKind, refetch } = useReplayTimeline(sessionKey);

  if (timeline) {
    return (
      <ReplayStoreProvider key={sessionKey} timeline={timeline}>
        <ReplayStage header={header} raceName={raceName} />
      </ReplayStoreProvider>
    );
  }
  return (
    <ReplayLayout
      header={header}
      status={<StatusSkeleton />}
      map={
        <ReplayLoader
          // `ready` always comes with a timeline
          phase={phase === 'ready' ? 'loading' : phase}
          errorKind={errorKind}
          onRetry={() => void refetch()}
          outline={outline}
        />
      }
      controls={<ControlsSkeleton />}
      tower={<TowerSkeleton />}
    />
  );
};
