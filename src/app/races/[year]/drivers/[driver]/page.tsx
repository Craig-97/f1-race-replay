import { Suspense } from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DriverSeason, DriverSeasonSkeleton } from '~/components/season';
import { getSeasonStats, getSeasonYears, seasonFrom } from '~/lib/data';
import { driverByCode } from '~/lib/season';

type Props = PageProps<'/races/[year]/drivers/[driver]'>;

export const instant = true;

/* The newest season with a race run: its drivers are built ahead, any other's on first visit */
export const generateStaticParams = async () => {
  for (const year of (await getSeasonYears()).toReversed()) {
    const stats = await getSeasonStats(year);
    if (stats) {
      return stats.drivers.map(({ code }) => ({
        year: String(year),
        driver: code.toLowerCase()
      }));
    }
  }
  return [];
};

/* The driver the URL names, with their season; null for an unknown season or driver */
const driverFrom = async (params: Props['params']) => {
  const [year, { driver: code }] = await Promise.all([seasonFrom(params), params]);
  const stats = year === undefined ? null : await getSeasonStats(year);
  const driver = stats ? driverByCode(stats, code) : undefined;
  return stats && driver ? { stats, driver } : null;
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const found = await driverFrom(params);
  if (!found) return {};
  const { stats, driver } = found;
  return {
    title: `${driver.name} ${stats.year}`,
    description: `${driver.name}'s ${stats.year} season with ${driver.team}: points by round, and every race's grid place and finish.`
  };
};

const Driver = async ({ params }: Pick<Props, 'params'>) => {
  const found = await driverFrom(params);
  if (!found) notFound();
  return <DriverSeason stats={found.stats} driver={found.driver} />;
};

export default function DriverPage({ params }: Props) {
  return (
    <Suspense fallback={<DriverSeasonSkeleton />}>
      <Driver params={params} />
    </Suspense>
  );
}
