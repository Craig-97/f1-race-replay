import { SeasonTabs } from '~/components/calendar';
import { BackLink, Entrance, EntranceItem } from '~/components/ui';
import { ROUTES } from '~/constants';
import { getSeasonStats, getSeasonYears } from '~/lib/data';
import { PAGE, TITLE } from '../constants';
import { SeasonCharts } from '../SeasonCharts';

/* A season's championships: the heading and season switcher, then the points and both tables */
export const SeasonStandings = async ({ year }: { year: number }) => {
  const [stats, years] = await Promise.all([getSeasonStats(year), getSeasonYears()]);
  const last = stats?.rounds.at(-1);

  return (
    <div className={PAGE}>
      <div className="flex flex-col gap-6">
        <BackLink href={ROUTES.season(year)}>All {year} races</BackLink>
        <Entrance className="flex flex-col gap-3">
          <EntranceItem>
            <h1 className={TITLE}>{year} Standings</h1>
          </EntranceItem>
          {last ? (
            <EntranceItem>
              <p className="text-lg text-pretty text-muted">
                After round {last.round}, the {last.name}.
              </p>
            </EntranceItem>
          ) : null}
        </Entrance>
        <SeasonTabs years={years} active={year} page="standings" />
      </div>
      {stats ? (
        // Another season starts with its own drivers and no line picked
        <SeasonCharts key={year} stats={stats} />
      ) : (
        <p className="rounded-xl panel p-5 text-pretty text-muted sm:p-6">
          No points have been scored in {year} yet.
        </p>
      )}
    </div>
  );
};
