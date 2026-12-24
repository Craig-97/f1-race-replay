import { Suspense } from 'react';
import { Metadata } from 'next';
import { Tyres, TyresSkeleton, RaceTabPanel, ResultsErrorBoundary } from '~/components/race';
import {
  finishedRaceFrom,
  getLapHistory,
  getRaceResult,
  raceFrom,
  resultOptions
} from '~/lib/data';
import { buildTyreHistory } from '~/lib/season';

type Params = PageProps<'/races/[year]/[slug]/tyres'>['params'];

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/tyres'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (race?.status !== 'finished') return {};
  return {
    title: `Tyres: ${race.name} ${race.year}`,
    description: `Every driver's tyre strategy in the ${race.year} ${race.name}: each stint's compound and laps.`
  };
};

const RaceTyres = async ({ params }: { params: Params }) => {
  const race = await finishedRaceFrom(params);
  const options = resultOptions(race);
  const [laps, classification] = await Promise.all([
    getLapHistory(options),
    getRaceResult(options)
  ]);
  return (
    <Tyres
      rows={laps ? buildTyreHistory({ laps, classification }) : []}
      totalLaps={laps?.totalLaps ?? 0}
    />
  );
};

export default function TyresPage({ params }: PageProps<'/races/[year]/[slug]/tyres'>) {
  return (
    <RaceTabPanel>
      <ResultsErrorBoundary heading="Tyres" subject="the tyre data" hideHeading>
        <Suspense fallback={<TyresSkeleton />}>
          <RaceTyres params={params} />
        </Suspense>
      </ResultsErrorBoundary>
    </RaceTabPanel>
  );
}
