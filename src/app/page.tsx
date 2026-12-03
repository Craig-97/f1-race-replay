import { notFound } from 'next/navigation';
import { LatestRaceHero, SeasonCalendar } from '~/components/calendar';
import { getLatestRace, getSeasonYears } from '~/lib/data';
import { getCircuitOutline } from '~/lib/track';

export const instant = true;

/*
 * The season of the latest finished race, with that race as the hero. Only cached data, so the
 * whole page is in the static shell and refreshes hourly without a redeploy.
 */
export default async function HomePage() {
  const [latest, years] = await Promise.all([getLatestRace(), getSeasonYears()]);
  // Before any race has finished (or with OpenF1 down at build), show the newest season
  const year = latest?.year ?? years.at(-1);
  if (year === undefined) notFound();

  return (
    <SeasonCalendar
      year={year}
      hero={
        latest ? (
          <LatestRaceHero race={latest} outline={getCircuitOutline(latest.circuitKey)} />
        ) : null
      }
    />
  );
}
