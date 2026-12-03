import { Suspense } from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CalendarSkeleton, SeasonCalendar } from '~/components/calendar';
import { getSeasonYears } from '~/lib/data';

export const instant = true;

// Every season is prerendered; any other year is not found
export const generateStaticParams = async () =>
  (await getSeasonYears()).map(year => ({ year: String(year) }));

/* The season the URL names, if it's one we show */
const seasonFrom = async (params: PageProps<'/races/[year]'>['params']) => {
  const [{ year }, years] = await Promise.all([params, getSeasonYears()]);
  return years.find(candidate => String(candidate) === year);
};

export const generateMetadata = async ({
  params
}: PageProps<'/races/[year]'>): Promise<Metadata> => {
  const year = await seasonFrom(params);
  return year === undefined ? {} : { title: `${year} Season` };
};

const Season = async ({ params }: Pick<PageProps<'/races/[year]'>, 'params'>) => {
  const year = await seasonFrom(params);
  if (year === undefined) notFound();
  return <SeasonCalendar year={year} />;
};

export default function SeasonPage({ params }: PageProps<'/races/[year]'>) {
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <Season params={params} />
    </Suspense>
  );
}
