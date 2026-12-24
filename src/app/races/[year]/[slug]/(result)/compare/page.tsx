import { Suspense } from 'react';
import { Metadata } from 'next';
import { Compare, CompareSkeleton } from '~/components/compare';
import { QueryProvider } from '~/components/query';
import { RaceTabPanel, ResultsErrorBoundary } from '~/components/race';
import {
  finishedRaceFrom,
  getLapHistory,
  getRaceResult,
  raceFrom,
  resultOptions
} from '~/lib/data';
import { LapHistory } from '~/lib/season';

type Params = PageProps<'/races/[year]/[slug]/compare'>['params'];

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/compare'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (race?.status !== 'finished') return {};
  return {
    title: `Compare drivers: ${race.name} ${race.year}`,
    description: `Any two drivers of the ${race.year} ${race.name} side by side: gap, lap times and telemetry of their fastest laps.`
  };
};

const NO_LAPS: LapHistory = { startedAt: 0, totalLaps: 0, drivers: [] };

const RaceCompare = async ({ params }: { params: Params }) => {
  const race = await finishedRaceFrom(params);
  const options = resultOptions(race);
  const [laps, classification] = await Promise.all([
    getLapHistory(options),
    getRaceResult(options)
  ]);
  const ran = new Set(laps?.drivers.map(driver => driver.driverNumber));
  return (
    <Compare
      sessionKey={race.sessionKey}
      laps={laps ?? NO_LAPS}
      drivers={classification
        .filter(row => ran.has(row.driverNumber))
        .map(({ driverNumber, code, name, team, teamColour, photo }) => ({
          driverNumber,
          code,
          name,
          team,
          teamColour,
          photo
        }))}
    />
  );
};

export default function ComparePage({ params }: PageProps<'/races/[year]/[slug]/compare'>) {
  return (
    <RaceTabPanel>
      <ResultsErrorBoundary heading="Compare" subject="the lap times" hideHeading>
        <Suspense fallback={<CompareSkeleton />}>
          <QueryProvider>
            <RaceCompare params={params} />
          </QueryProvider>
        </Suspense>
      </ResultsErrorBoundary>
    </RaceTabPanel>
  );
}
