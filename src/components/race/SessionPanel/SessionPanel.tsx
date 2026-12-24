import { sessionRaceFrom } from '~/lib/data';
import { SessionKind } from '~/lib/season';
import { RaceTabPanel } from '../RaceTabPanel';
import { SessionFrame } from '../SessionFrame';
import { SessionResult } from '../SessionResult';

interface SessionPanelProps {
  params: Promise<{ year: string; slug: string }>;
  kind: Exclude<SessionKind, 'race'>;
}

const Result = async ({ params, kind }: SessionPanelProps) => {
  const [race, { slug }] = await Promise.all([sessionRaceFrom(params, kind), params]);
  return <SessionResult race={race} slug={slug} kind={kind} />;
};

/* The page of a weekend session other than the race, under the session switcher */
export const SessionPanel = ({ params, kind }: SessionPanelProps) => (
  <RaceTabPanel>
    <SessionFrame kind={kind}>
      <Result params={params} kind={kind} />
    </SessionFrame>
  </RaceTabPanel>
);
