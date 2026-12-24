import { ROUTES } from '~/constants';
import { Race } from '~/lib/season';
import { RaceTabNav } from '../RaceTabNav';

interface RaceTabsProps {
  year: number;
  slug: string;
  hasSprint: boolean;
  // The race whose tabs the build rendered ahead (the latest), if there is one
  builtRace: Pick<Race, 'year' | 'slug'> | null;
}

const tabHrefs = (year: number, slug: string) => ({
  classification: ROUTES.race(year, slug),
  qualifying: ROUTES.raceQualifying(year, slug),
  'lap-chart': ROUTES.raceLapChart(year, slug),
  tyres: ROUTES.raceTyres(year, slug),
  'fastest-laps': ROUTES.raceFastestLaps(year, slug),
  compare: ROUTES.raceCompare(year, slug),
  championship: ROUTES.raceChampionship(year, slug),
  sprint: ROUTES.raceSprint(year, slug)
});

/* The built race's tabs that load data of their own: their routes' skeletons cost nothing there */
const shellsFrom = (race: RaceTabsProps['builtRace']) => {
  if (!race?.slug) return [];
  const { classification: _, sprint: __, ...hrefs } = tabHrefs(race.year, race.slug);
  return Object.values(hrefs);
};

/*
 * The tab bar for one race's results. Prefetching a page the build didn't render makes Next.js
 * render it, which fetches its data, so only the built race's tab links prefetch their own page.
 */
export const RaceTabs = ({ year, slug, hasSprint, builtRace }: RaceTabsProps) => {
  const isBuilt = builtRace?.year === year && builtRace.slug === slug;

  return (
    <RaceTabNav
      hrefs={tabHrefs(year, slug)}
      hasSprint={hasSprint}
      shellHrefs={isBuilt ? null : shellsFrom(builtRace)}
    />
  );
};
