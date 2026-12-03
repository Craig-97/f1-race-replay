import { Suspense } from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { preload } from 'react-dom';
import { ReplayHeader, ReplayPlayer, ReplaySkeleton } from '~/components/replay';
import { ROUTES } from '~/constants';
import { getLatestRace, getRace } from '~/lib/data';
import { getCircuitOutline } from '~/lib/track';

type Params = PageProps<'/races/[year]/[slug]/replay'>['params'];

/*
 * Only the latest race's replay page is built ahead; every other one gets the skeleton at once
 * and is prerendered on its first visit (ISR)
 */
export const generateStaticParams = async () => {
  const latest = await getLatestRace();
  return latest?.slug ? [{ year: String(latest.year), slug: latest.slug }] : [];
};

/* The finished race the URL names, or null (unknown, cancelled, or not replayable yet) */
const replayableRace = async (params: Params) => {
  const { year, slug } = await params;
  if (!/^\d{4}$/.test(year)) return null;
  const race = await getRace(Number(year), slug);
  return race?.status === 'finished' && race.slug ? { ...race, slug: race.slug } : null;
};

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/replay'>): Promise<Metadata> => {
  const race = await replayableRace(params);
  if (!race) return {};
  return {
    title: `Replay: ${race.name} ${race.year}`,
    description: `Rewatch the ${race.year} ${race.name} as live timing: every car on the track map, lap by lap.`
  };
};

const Replay = async ({ params }: { params: Params }) => {
  const race = await replayableRace(params);
  if (!race) notFound();
  // Starts the timeline download with the HTML rather than after hydration. The player's
  // fetch has the same URL and mode, so the browser hands it the preloaded response.
  preload(ROUTES.replayTimeline(race.sessionKey), { as: 'fetch', crossOrigin: 'anonymous' });
  return (
    <ReplayPlayer
      key={race.sessionKey}
      sessionKey={race.sessionKey}
      raceName={race.name}
      header={<ReplayHeader race={race} slug={race.slug} />}
      outline={getCircuitOutline(race.circuitKey)}
    />
  );
};

export default function ReplayPage({ params }: PageProps<'/races/[year]/[slug]/replay'>) {
  return (
    <Suspense fallback={<ReplaySkeleton />}>
      <Replay params={params} />
    </Suspense>
  );
}
