import { ROUTES } from '~/constants';
import { RaceTabNav } from '../RaceTabNav';

/* The tab bar for one race's results */
export const RaceTabs = ({ year, slug }: { year: number; slug: string }) => (
  <RaceTabNav
    hrefs={{
      classification: ROUTES.race(year, slug),
      'fastest-laps': ROUTES.raceFastestLaps(year, slug),
      championship: ROUTES.raceChampionship(year, slug)
    }}
  />
);
