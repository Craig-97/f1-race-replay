import { Suspense } from 'react';
import { Metadata } from 'next';
import {
  Qualifying,
  QualifyingSkeleton,
  RaceTabPanel,
  ResultsErrorBoundary
} from '~/components/race';
import { finishedRaceFrom, getQualifying, raceFrom, resultOptions } from '~/lib/data';

type Params = PageProps<'/races/[year]/[slug]/qualifying'>['params'];

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/qualifying'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (race?.status !== 'finished') return {};
  return {
    title: `Qualifying: ${race.name} ${race.year}`,
    description: `How the ${race.year} ${race.name} grid was set: every driver's Q1, Q2 and Q3 times and gaps.`
  };
};

const RaceQualifying = async ({ params }: { params: Params }) => {
  const race = await finishedRaceFrom(params);
  return <Qualifying rows={await getQualifying(resultOptions(race))} year={race.year} />;
};

export default function QualifyingPage({ params }: PageProps<'/races/[year]/[slug]/qualifying'>) {
  return (
    <RaceTabPanel>
      <ResultsErrorBoundary heading="Qualifying" subject="the qualifying times" hideHeading>
        <Suspense fallback={<QualifyingSkeleton />}>
          <RaceQualifying params={params} />
        </Suspense>
      </ResultsErrorBoundary>
    </RaceTabPanel>
  );
}
