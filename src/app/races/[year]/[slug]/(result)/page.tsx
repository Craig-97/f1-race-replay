import { Suspense } from 'react';
import { Metadata } from 'next';
import { navigation } from 'next/cache';
import {
  Classification,
  ClassificationSkeleton,
  RaceTabPanel,
  ResultsErrorBoundary,
  SessionFrame,
  SessionResult
} from '~/components/race';
import { raceFrom, resultFrom } from '~/lib/data';
import { newestSession } from '~/lib/season';

type Params = PageProps<'/races/[year]/[slug]'>['params'];

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (!race) return {};
  return {
    title: `${race.name} ${race.year}`,
    description:
      race.status === 'finished'
        ? `Results of the ${race.year} ${race.name}, its fastest laps and the championship after it, and its replay as live timing.`
        : `Results of the ${race.year} ${race.name} weekend, session by session as they come in.`
  };
};

// Below `navigation()`, like the podium: a hover prefetch doesn't fetch the race result
const RaceClassification = async ({ params }: { params: Params }) => {
  await navigation();
  const [result, race, { slug }] = await Promise.all([
    resultFrom(params),
    raceFrom(params),
    params
  ]);
  if (!race) return null;
  if (result) return <Classification classification={result} year={race.year} />;
  // Before the race, the last session run
  const kind = newestSession(race)?.kind;
  if (!kind || kind === 'race') return null;
  return (
    <SessionFrame kind={kind}>
      <SessionResult race={race} slug={slug} kind={kind} />
    </SessionFrame>
  );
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
