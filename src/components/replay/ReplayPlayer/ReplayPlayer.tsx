'use client';

import { ReactNode } from 'react';
import { useReplayTimeline } from '~/hooks';
import { CircuitOutline } from '~/lib/track';
import { ReplayStoreProvider } from '~/state/replay';
import { ReplayLoader } from '../ReplayLoader';
import { ReplayStage, SessionParts } from '../ReplayStage';

interface ReplayPlayerProps {
  sessionKey: number;
  raceName: string;
  /* The top bar, rendered on the server */
  header: ReactNode;
  /* For the loader; undefined for a circuit not in circuits.json yet */
  outline?: CircuitOutline;
  /* For a session that isn't a race */
  parts?: SessionParts;
}

/*
 * Loads the race's timeline from our route handler, then plays it. The player's state is per
 * race: the page keys this component by session key, so another race starts with a fresh store.
 */
export const ReplayPlayer = ({
  sessionKey,
  raceName,
  header,
  outline,
  parts
}: ReplayPlayerProps) => {
  const { timeline, phase, errorKind, refetch } = useReplayTimeline(sessionKey);

  return (
    <ReplayStoreProvider timeline={timeline} session={parts?.session}>
      <ReplayStage
        header={header}
        raceName={raceName}
        failed={phase === 'error'}
        parts={parts}
        loader={
          <ReplayLoader
            // `ready` always comes with a timeline, and then the loader isn't shown
            phase={phase === 'ready' ? 'loading' : phase}
            errorKind={errorKind}
            onRetry={() => void refetch()}
            outline={outline}
          />
        }
      />
    </ReplayStoreProvider>
  );
};
