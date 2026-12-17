import { Suspense } from 'react';
import { cacheLife, navigation } from 'next/cache';
import { notFound } from 'next/navigation';
import {
  Podium,
  PodiumSkeleton,
  RaceHero,
  RaceHeroSkeleton,
  RaceTabs,
  RaceTabsSkeleton,
  ResultsErrorBoundary,
  TopLanding
} from '~/components/race';
import { getLatestRace, raceFrom, resultFrom } from '~/lib/data';
import { getCircuitOutline } from '~/lib/track';

type Params = LayoutProps<'/races/[year]/[slug]'>['params'];

/*
 * The race whose pages the build renders ahead: the latest race when this entry was filled, which
 * at build is the one `generateStaticParams` lists. Its own lifetime outlasts the hourly latest
 * race inside (an explicit outer `cacheLife` wins), so the race pages that read it aren't hourly.
 * A new server instance refills it with the then latest race.
 */
const getBuiltRace = async () => {
  'use cache';
  cacheLife('max');
  return getLatestRace();
};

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
  return <RaceHero race={race} outline={getCircuitOutline(race.circuitKey)} />;
};

// Below `navigation()`: a card's per-link prefetch renders only the hero (no OpenF1 calls for a
// result on hover); this renders when the visitor navigates. Static prerenders still include it
const RacePodium = async ({ params }: { params: Params }) => {
  await navigation();
  const result = await resultFrom(params);
  return result ? <Podium classification={result} /> : null;
};

// Only finished races have results to switch between
const Tabs = async ({ params }: { params: Params }) => {
  await navigation();
  const race = await raceFrom(params);
  if (race?.status !== 'finished') return null;
  const [{ slug }, built] = await Promise.all([params, getBuiltRace()]);
  return <RaceTabs year={race.year} slug={slug} builtRace={built} />;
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
      <Suspense fallback={<RaceTabsSkeleton />}>
        <Tabs params={params} />
      </Suspense>
      {children}
    </div>
  );
}
