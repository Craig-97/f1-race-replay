import { ReactNode, Suspense } from 'react';
import { sessionFrom } from '~/lib/data';
import { SESSION_LABELS, SessionKind } from '~/lib/season';
import { RaceTabPanel } from '../RaceTabPanel';
import { ResultsErrorBoundary } from '../ResultsErrorBoundary';
import { SessionResult } from '../SessionResult';

interface SessionPanelProps {
  params: Promise<{ year: string; slug: string }>;
  kind: Exclude<SessionKind, 'race'>;
  // What failed to load, in its error message
  subject: string;
  skeleton: ReactNode;
}

const Result = async ({ params, kind }: Pick<SessionPanelProps, 'params' | 'kind'>) => {
  const [{ race }, { slug }] = await Promise.all([sessionFrom(params, kind), params]);
  return <SessionResult race={race} slug={slug} kind={kind} />;
};

/* The page of a weekend session other than the race, under the session switcher */
export const SessionPanel = ({ params, kind, subject, skeleton }: SessionPanelProps) => (
  <RaceTabPanel>
    <ResultsErrorBoundary heading={SESSION_LABELS[kind]} subject={subject} hideHeading>
      <Suspense fallback={skeleton}>
        <Result params={params} kind={kind} />
      </Suspense>
    </ResultsErrorBoundary>
  </RaceTabPanel>
);
