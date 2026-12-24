import { Metadata } from 'next';
import { QualifyingSkeleton, SessionPanel } from '~/components/race';
import { raceFrom } from '~/lib/data';
import { hasSession } from '~/lib/season';

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/qualifying'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (!race || !hasSession(race, 'qualifying')) return {};
  return {
    title: `Qualifying: ${race.name} ${race.year}`,
    description: `How the ${race.year} ${race.name} grid was set: every driver's Q1, Q2 and Q3 times and gaps.`
  };
};

export default function QualifyingPage({ params }: PageProps<'/races/[year]/[slug]/qualifying'>) {
  return (
    <SessionPanel
      params={params}
      kind="qualifying"
      subject="the qualifying times"
      skeleton={<QualifyingSkeleton />}
    />
  );
}
