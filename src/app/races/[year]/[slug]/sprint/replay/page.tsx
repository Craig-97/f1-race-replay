import { Suspense } from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { QueryProvider } from '~/components/query';
import { ReplayHeader, ReplayPlayer, ReplaySkeleton } from '~/components/replay';
import { ROUTES } from '~/constants';
import { getLatestSprint, raceFrom } from '~/lib/data';
import { sprintRace } from '~/lib/season';
import { getCircuitOutline } from '~/lib/track';

type Props = PageProps<'/races/[year]/[slug]/sprint/replay'>;

export const instant = true;

/* As the race replay: only the latest sprint's page is built ahead, the rest on first visit */
export const generateStaticParams = async () => {
  const latest = await getLatestSprint();
  return latest?.slug ? [{ year: String(latest.year), slug: latest.slug }] : [];
};

/* The finished sprint of the race the URL names, or null (no sprint, or not replayable yet) */
const replayableSprint = async (params: Props['params']) => {
  const race = await raceFrom(params);
  const sprint = race ? sprintRace(race) : null;
  return sprint?.status === 'finished' && sprint.slug ? { ...sprint, slug: sprint.slug } : null;
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const sprint = await replayableSprint(params);
  if (!sprint) return {};
  return {
    title: `Replay: ${sprint.name} ${sprint.year}`,
    description: `Rewatch the ${sprint.year} ${sprint.name} as live timing: every car on the track map, lap by lap.`
  };
};

const SprintReplay = async ({ params }: Pick<Props, 'params'>) => {
  const sprint = await replayableSprint(params);
  if (!sprint) notFound();
  return (
    <ReplayPlayer
      key={sprint.sessionKey}
      sessionKey={sprint.sessionKey}
      raceName={sprint.name}
      header={<ReplayHeader race={sprint} backHref={ROUTES.raceSprint(sprint.year, sprint.slug)} />}
      outline={getCircuitOutline(sprint)}
    />
  );
};

export default function SprintReplayPage({ params }: Props) {
  return (
    <QueryProvider>
      <Suspense fallback={<ReplaySkeleton />}>
        <SprintReplay params={params} />
      </Suspense>
    </QueryProvider>
  );
}
