import { Metadata } from 'next';
import { PracticeSkeleton, SessionPanel } from '~/components/race';
import { raceFrom } from '~/lib/data';
import { hasSession } from '~/lib/season';

export const instant = true;

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]/[slug]/practice-1'>): Promise<Metadata> => {
  const race = await raceFrom(params);
  if (!race || !hasSession(race, 'practice-1')) return {};
  return {
    title: `Practice 1: ${race.name} ${race.year}`,
    description: `Every driver's best lap in practice 1 for the ${race.year} ${race.name}, with gaps and laps run.`
  };
};

export default function Practice1Page({ params }: PageProps<'/races/[year]/[slug]/practice-1'>) {
  return (
    <SessionPanel
      params={params}
      kind="practice-1"
      subject="the practice times"
      skeleton={<PracticeSkeleton />}
    />
  );
}
