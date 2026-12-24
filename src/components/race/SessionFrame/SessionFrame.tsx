import { ReactNode, Suspense } from 'react';
import { SESSION_LABELS, SessionKind } from '~/lib/season';
import { PracticeSkeleton } from '../PracticeSkeleton';
import { QualifyingSkeleton } from '../QualifyingSkeleton';
import { ResultsErrorBoundary } from '../ResultsErrorBoundary';
import { SprintResultSkeleton } from '../SprintResultSkeleton';

type FramedKind = Exclude<SessionKind, 'race'>;

interface SessionFrameProps {
  kind: FramedKind;
  children: ReactNode;
}

const PRACTICE = { subject: 'the practice times', skeleton: <PracticeSkeleton /> };

// What failed to load, in its error message, and what stands in while it loads
const FRAMES: Record<FramedKind, { subject: string; skeleton: ReactNode }> = {
  'practice-1': PRACTICE,
  'practice-2': PRACTICE,
  'practice-3': PRACTICE,
  'sprint-qualifying': {
    subject: 'the sprint qualifying times',
    skeleton: <QualifyingSkeleton sprint />
  },
  sprint: { subject: 'the sprint', skeleton: <SprintResultSkeleton /> },
  qualifying: { subject: 'the qualifying times', skeleton: <QualifyingSkeleton /> }
};

/* A session's result with its own skeleton and error message, so a failure stays inside it */
export const SessionFrame = ({ kind, children }: SessionFrameProps) => (
  <ResultsErrorBoundary heading={SESSION_LABELS[kind]} subject={FRAMES[kind].subject} hideHeading>
    <Suspense fallback={FRAMES[kind].skeleton}>{children}</Suspense>
  </ResultsErrorBoundary>
);
