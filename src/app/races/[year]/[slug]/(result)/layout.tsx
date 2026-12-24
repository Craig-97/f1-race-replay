import { Suspense } from 'react';
import { navigation } from 'next/cache';
import { notFound } from 'next/navigation';
import {
  Podium,
  PodiumSkeleton,
  RaceHero,
  RaceHeroSkeleton,
  RaceOnly,
  RaceTabs,
  RaceTabsSkeleton,
  ResultsErrorBoundary,
  Sessions,
  SessionsSkeleton,
  TopLanding
} from '~/components/race';
import { getBuiltRace, raceFrom, resultFrom } from '~/lib/data';
import { isUnderWay } from '~/lib/season';
import { getCircuitOutline } from '~/lib/track';

type Params = LayoutProps<'/races/[year]/[slug]'>['params'];

/*
 * Only the latest race is built ahead, with its tabs; every other race page gets the App Shell at
 * once and is prerendered on its first visit (ISR)
 */
export const generateStaticParams = async () => {
  const built = await getBuiltRace();
  return built?.slug ? [{ year: String(built.year), slug: built.slug }] : [];
};

const Hero = async ({ params }: { params: Params }) => {
  const race = await raceFrom(params);
  if (!race) notFound();
  return <RaceHero race={race} outline={getCircuitOutline(race)} />;
};

// Below `navigation()`: a card's per-link prefetch renders only the hero (no OpenF1 calls for a
// result on hover); this renders when the visitor navigates. Static prerenders still include it
const RacePodium = async ({ params }: { params: Params }) => {
  await navigation();
  const result = await resultFrom(params);
  return result ? <Podium classification={result} /> : null;
};

// The weekend's sessions, then the race's own tabs once it's finished
const Tabs = async ({ params }: { params: Params }) => {
  await navigation();
  const race = await raceFrom(params);
  // Nothing to switch between before the weekend's first session has been run
  if (!race || (race.status !== 'finished' && !isUnderWay(race))) return null;
  const [{ slug }, built] = await Promise.all([params, getBuiltRace()]);
  return (
    <>
      <Sessions race={race} slug={slug} builtRace={built} />
      {race.status === 'finished' ? (
        <RaceOnly>
          <RaceTabs year={race.year} slug={slug} builtRace={built} />
        </RaceOnly>
      ) : null}
    </>
  );
};

/*
 * The race page around its results tabs: the hero, podium and tab bar stay mounted while the tab
 * below them changes. The replay is outside this route group.
 */
export default function RaceResultLayout({
  params,
  children
}: LayoutProps<'/races/[year]/[slug]'>) {
  return (
    <div className="page-container flex flex-col pt-8 pb-16 sm:pt-10 sm:pb-24">
      <TopLanding />
      <div className="flex flex-col gap-12 sm:gap-16">
        <Suspense fallback={<RaceHeroSkeleton />}>
          <Hero params={params} />
        </Suspense>
        <ResultsErrorBoundary heading="Podium">
          <Suspense fallback={<PodiumSkeleton />}>
            <RacePodium params={params} />
          </Suspense>
        </ResultsErrorBoundary>
      </div>
      {/* A direct child of the page column, so the bar stays stuck all the way down a tab */}
      <Suspense
        fallback={
          <>
            <SessionsSkeleton />
            <RaceOnly>
              <RaceTabsSkeleton />
            </RaceOnly>
          </>
        }>
        <Tabs params={params} />
      </Suspense>
      {children}
    </div>
  );
}
