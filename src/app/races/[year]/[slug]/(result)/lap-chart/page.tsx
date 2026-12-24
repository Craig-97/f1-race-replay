import { Suspense } from 'react';
import { Metadata } from 'next';
import { LapChart, LapChartSkeleton } from '~/components/lapChart';
import { RaceTabPanel, ResultsErrorBoundary } from '~/components/race';
import {
  finishedRaceFrom,
  getLapHistory,
  getRaceResult,
  raceFrom,
  resultOptions
} from '~/lib/data';
import { buildLapChart } from '~/lib/season';

type Params = PageProps<'/races/[year]/[slug]/lap-chart'>['params'];

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/lap-chart'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (race?.status !== 'finished') return {};
  return {
    title: `Lap chart: ${race.name} ${race.year}`,
    description: `Every driver's position on every lap of the ${race.year} ${race.name}, from the grid to the flag.`
  };
};

const RaceLapChart = async ({ params }: { params: Params }) => {
  const race = await finishedRaceFrom(params);
  const options = resultOptions(race);
  const [laps, classification] = await Promise.all([
    getLapHistory(options),
    getRaceResult(options)
  ]);
  return <LapChart drivers={laps ? buildLapChart({ laps, classification }) : []} />;
};

export default function LapChartPage({ params }: PageProps<'/races/[year]/[slug]/lap-chart'>) {
  return (
    <RaceTabPanel>
      <ResultsErrorBoundary heading="Lap chart" subject="the lap chart" hideHeading>
        <Suspense fallback={<LapChartSkeleton />}>
          <RaceLapChart params={params} />
        </Suspense>
      </ResultsErrorBoundary>
    </RaceTabPanel>
  );
}
