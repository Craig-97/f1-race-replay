import { Suspense } from 'react';
import { Metadata } from 'next';
import {
  ChampionshipSkeleton,
  RaceTabPanel,
  ResultsErrorBoundary,
  StandingsTables
} from '~/components/race';
import { finishedRaceFrom, getRaceStandings, raceFrom } from '~/lib/data';

type Params = PageProps<'/races/[year]/[slug]/championship'>['params'];

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/championship'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (race?.status !== 'finished') return {};
  return {
    title: `Championship after the ${race.name} ${race.year}`,
    description: `Drivers' and constructors' standings after the ${race.year} ${race.name}: points gained and places up or down.`
  };
};

const RaceChampionship = async ({ params }: { params: Params }) => {
  const race = await finishedRaceFrom(params);
  const standings = await getRaceStandings({ year: race.year, sessionKey: race.sessionKey });
  return <StandingsTables standings={standings} raceName={race.name} />;
};

export default function ChampionshipPage({
  params
}: PageProps<'/races/[year]/[slug]/championship'>) {
  return (
    <RaceTabPanel>
      <ResultsErrorBoundary heading="Championship" subject="the standings" hideHeading>
        <Suspense fallback={<ChampionshipSkeleton />}>
          <RaceChampionship params={params} />
        </Suspense>
      </ResultsErrorBoundary>
    </RaceTabPanel>
  );
}
