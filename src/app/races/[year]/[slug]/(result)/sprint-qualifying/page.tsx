import { Metadata } from 'next';
import { QualifyingSkeleton, SessionPanel } from '~/components/race';
import { raceFrom } from '~/lib/data';
import { hasSession } from '~/lib/season';

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/sprint-qualifying'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (!race || !hasSession(race, 'sprint-qualifying')) return {};
  return {
    title: `Sprint qualifying: ${race.name} ${race.year}`,
    description: `How the sprint grid was set at the ${race.year} ${race.name}: every driver's SQ1, SQ2 and SQ3 times and gaps.`
  };
};

export default function SprintQualifyingPage({
  params
}: PageProps<'/races/[year]/[slug]/sprint-qualifying'>) {
  return (
    <SessionPanel
      params={params}
      kind="sprint-qualifying"
      subject="the sprint qualifying times"
      skeleton={<QualifyingSkeleton sprint />}
    />
  );
}
