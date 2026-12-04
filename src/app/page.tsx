import { notFound } from 'next/navigation';
import { LatestRaceHero, SeasonCalendar } from '~/components/calendar';
import { LiveRaceHero } from '~/components/home';
import { getLatestRace, getOpeningLap, getSeasonYears } from '~/lib/data';
import { getCircuitOutline } from '~/lib/track';

export const instant = true;

/*
 * The season of the latest finished race, under a live preview of that race's opening lap, or
 * with the race as the calendar's hero when it has no replay. Only cached data, so the whole page
 * is in the static shell and refreshes hourly without a redeploy.
 */
export default async function HomePage() {
  const [latest, years] = await Promise.all([getLatestRace(), getSeasonYears()]);
  // Before any race has finished (or with OpenF1 down at build), show the newest season
  const year = latest?.year ?? years.at(-1);
  if (year === undefined) notFound();
  const excerpt = latest ? await getOpeningLap(latest.sessionKey) : null;

  if (latest && excerpt) {
    return (
      <>
        <LiveRaceHero race={latest} excerpt={excerpt} />
        <SeasonCalendar year={year} headingLevel={2} />
      </>
    );
  }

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
