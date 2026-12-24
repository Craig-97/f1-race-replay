import { Suspense } from 'react';
import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import {
  ClassificationSkeleton,
  RaceTabPanel,
  ResultsErrorBoundary,
  SprintResult
} from '~/components/race';
import { ROUTES } from '~/constants';
import { finishedRaceFrom, getRaceResult, raceFrom, resultOptions } from '~/lib/data';
import { sprintRace } from '~/lib/season';

type Params = PageProps<'/races/[year]/[slug]/sprint'>['params'];

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/sprint'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (race?.status !== 'finished' || !race.sprint) return {};
  return {
    title: `Sprint: ${race.name} ${race.year}`,
    description: `The result of the ${race.year} ${race.name} sprint, and its replay as live timing.`
  };
};

const RaceSprint = async ({ params }: { params: Params }) => {
  const [race, { slug }] = await Promise.all([finishedRaceFrom(params), params]);
  const sprint = sprintRace(race);
  if (!sprint) redirect(ROUTES.race(race.year, slug));
  const finished = sprint.status === 'finished';
  return (
    <SprintResult
      sprint={sprint}
      slug={slug}
      classification={finished ? await getRaceResult(resultOptions(sprint)) : null}
    />
  );
};

export default function SprintPage({ params }: PageProps<'/races/[year]/[slug]/sprint'>) {
  return (
    <RaceTabPanel>
      <ResultsErrorBoundary heading="Sprint" subject="the sprint" hideHeading>
        <Suspense fallback={<ClassificationSkeleton />}>
          <RaceSprint params={params} />
        </Suspense>
      </ResultsErrorBoundary>
    </RaceTabPanel>
  );
}
