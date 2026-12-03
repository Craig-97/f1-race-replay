import { Suspense } from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  Classification,
  ClassificationSkeleton,
  Podium,
  PodiumSkeleton,
  RaceHero,
  RaceHeroSkeleton,
  ResultsErrorBoundary
} from '~/components/race';
import { getLatestRace, getRace, getRaceResult } from '~/lib/data';
import { getCircuitOutline } from '~/lib/track';

type Params = PageProps<'/races/[year]/[slug]'>['params'];

export const instant = true;

/*
 * Only the latest race is built ahead; every other race page gets the App Shell at once and is
 * prerendered on its first visit (ISR)
 */
export const generateStaticParams = async () => {
  const latest = await getLatestRace();
  return latest?.slug ? [{ year: String(latest.year), slug: latest.slug }] : [];
};

/* The race the URL names, or null (unknown year or slug, or a cancelled race) */
const raceFrom = async (params: Params) => {
  const { year, slug } = await params;
  return /^\d{4}$/.test(year) ? getRace(Number(year), slug) : null;
};

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (!race) return {};
  return {
    title: `${race.name} ${race.year}`,
    description: `Results of the ${race.year} ${race.name}, and its replay as live timing.`
  };
};

const Hero = async ({ params }: { params: Params }) => {
  const race = await raceFrom(params);
  if (!race) notFound();
  return <RaceHero race={race} outline={getCircuitOutline(race.circuitKey)} />;
};

/* The official result, for finished races only (the others show the replay note instead) */
const resultFor = async (params: Params) => {
  const race = await raceFrom(params);
  if (!race) notFound();
  return race.status === 'finished' ? getRaceResult(race.sessionKey) : null;
};

const RacePodium = async ({ params }: { params: Params }) => {
  const result = await resultFor(params);
  return result ? <Podium classification={result} /> : null;
};

const RaceClassification = async ({ params }: { params: Params }) => {
  const result = await resultFor(params);
  return result ? <Classification classification={result} /> : null;
};

export default function RacePage({ params }: PageProps<'/races/[year]/[slug]'>) {
  return (
    <div className="page-container flex flex-col gap-12 pt-8 pb-16 sm:gap-16 sm:pt-10 sm:pb-24">
      <Suspense fallback={<RaceHeroSkeleton />}>
        <Hero params={params} />
      </Suspense>
      <ResultsErrorBoundary>
        <Suspense fallback={<PodiumSkeleton />}>
          <RacePodium params={params} />
        </Suspense>
        <Suspense fallback={<ClassificationSkeleton />}>
          <RaceClassification params={params} />
        </Suspense>
      </ResultsErrorBoundary>
    </div>
  );
}
