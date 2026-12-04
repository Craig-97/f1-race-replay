import { Suspense } from 'react';
import { Metadata } from 'next';
import { FastestLapsSkeleton, RaceTabPanel, ResultsErrorBoundary } from '~/components/race';
import { finishedRaceFrom, raceFrom } from '~/lib/data';

type Params = PageProps<'/races/[year]/[slug]/fastest-laps'>['params'];

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/fastest-laps'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (race?.status !== 'finished') return {};
  return {
    title: `Fastest laps: ${race.name} ${race.year}`,
    description: `Every driver's fastest lap in the ${race.year} ${race.name}: lap time, sectors, the lap it was set on and the tyre.`
  };
};

const RaceFastestLaps = async ({ params }: { params: Params }) => {
  await finishedRaceFrom(params);
  return <FastestLapsSkeleton />;
};

export default function FastestLapsPage({
  params
}: PageProps<'/races/[year]/[slug]/fastest-laps'>) {
  return (
    <RaceTabPanel>
      <ResultsErrorBoundary heading="Fastest laps" subject="the lap times" hideHeading>
        <Suspense fallback={<FastestLapsSkeleton />}>
          <RaceFastestLaps params={params} />
        </Suspense>
      </ResultsErrorBoundary>
    </RaceTabPanel>
  );
}
