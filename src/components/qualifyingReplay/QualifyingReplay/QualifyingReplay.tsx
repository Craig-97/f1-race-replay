import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { ROUTES } from '~/constants';
import { replayableQualifying } from '~/lib/data';
import { QualifyingKind } from '~/lib/season';
import { getCircuitOutline } from '~/lib/track';
import { QueryProvider } from '../../query';
import { ReplayHeader } from '../../replay/ReplayHeader';
import { ReplaySkeleton } from '../../replay/ReplaySkeleton';
import { QualifyingPlayer } from '../QualifyingPlayer';

interface QualifyingReplayProps {
  params: Promise<{ year: string; slug: string }>;
  kind: QualifyingKind;
}

const RESULT_ROUTES = {
  qualifying: ROUTES.raceQualifying,
  'sprint-qualifying': ROUTES.raceSprintQualifying
};

const Replay = async ({ params, kind }: QualifyingReplayProps) => {
  const session = await replayableQualifying(params, kind);
  if (!session) notFound();
  return (
    <QualifyingPlayer
      key={session.sessionKey}
      sessionKey={session.sessionKey}
      raceName={session.name}
      header={
        <ReplayHeader race={session} backHref={RESULT_ROUTES[kind](session.year, session.slug)} />
      }
      outline={getCircuitOutline(session)}
    />
  );
};

/* The replay page of qualifying or sprint qualifying */
export const QualifyingReplay = (props: QualifyingReplayProps) => (
  <QueryProvider>
    <Suspense fallback={<ReplaySkeleton qualifying />}>
      <Replay {...props} />
    </Suspense>
  </QueryProvider>
);
