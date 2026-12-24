import { Suspense } from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SeasonStandings, SeasonStandingsSkeleton } from '~/components/season';
import { getSeasonYears, seasonFrom } from '~/lib/data';

type Props = PageProps<'/races/[year]/standings'>;

export const instant = true;

// Every season is prerendered; any other year is not found
export const generateStaticParams = async () =>
  (await getSeasonYears()).map(year => ({ year: String(year) }));

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const year = await seasonFrom(params);
  if (year === undefined) return {};
  return {
    title: `${year} Standings`,
    description: `The ${year} Formula 1 drivers' and constructors' championships, round by round.`
  };
};

const Standings = async ({ params }: Pick<Props, 'params'>) => {
  const year = await seasonFrom(params);
  if (year === undefined) notFound();
  return <SeasonStandings year={year} />;
};

export default function StandingsPage({ params }: Props) {
  return (
    <Suspense fallback={<SeasonStandingsSkeleton />}>
      <Standings params={params} />
    </Suspense>
  );
}
