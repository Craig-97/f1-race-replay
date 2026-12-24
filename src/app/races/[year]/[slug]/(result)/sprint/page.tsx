import { Metadata } from 'next';
import { SessionPanel, SprintResultSkeleton } from '~/components/race';
import { raceFrom } from '~/lib/data';
import { hasSession } from '~/lib/season';

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/sprint'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (!race || !hasSession(race, 'sprint')) return {};
  return {
    title: `Sprint: ${race.name} ${race.year}`,
    description: `The result of the ${race.year} ${race.name} sprint, and its replay as live timing.`
  };
};

export default function SprintPage({ params }: PageProps<'/races/[year]/[slug]/sprint'>) {
  return (
    <SessionPanel
      params={params}
      kind="sprint"
      subject="the sprint"
      skeleton={<SprintResultSkeleton />}
    />
  );
}
