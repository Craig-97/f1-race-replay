import { Suspense } from 'react';
import { Metadata } from 'next';
import { navigation } from 'next/cache';
import {
  Classification,
  ClassificationSkeleton,
  RaceTabPanel,
  ResultsErrorBoundary
} from '~/components/race';
import { raceFrom, resultFrom } from '~/lib/data';

type Params = PageProps<'/races/[year]/[slug]'>['params'];

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (!race) return {};
  return {
    title: `${race.name} ${race.year}`,
    description: `Results of the ${race.year} ${race.name}, its fastest laps and the championship after it, and its replay as live timing.`
  };
};

// Below `navigation()`, like the podium: a hover prefetch doesn't fetch the race result
const RaceClassification = async ({ params }: { params: Params }) => {
  await navigation();
  const [result, race] = await Promise.all([resultFrom(params), raceFrom(params)]);
  return result && race ? <Classification classification={result} year={race.year} /> : null;
};

export default function RacePage({ params }: PageProps<'/races/[year]/[slug]'>) {
  return (
    <RaceTabPanel>
      <ResultsErrorBoundary heading="Classification" hideHeading>
        <Suspense fallback={<ClassificationSkeleton />}>
          <RaceClassification params={params} />
        </Suspense>
      </ResultsErrorBoundary>
    </RaceTabPanel>
  );
}
