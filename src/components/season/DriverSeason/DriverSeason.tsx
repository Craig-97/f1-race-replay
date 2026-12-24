import { BackLink, DriverPhoto, Entrance, EntranceItem, TeamBar } from '~/components/ui';
import { ROUTES } from '~/constants';
import { bestFinish, formatPoints, SeasonDriver, SeasonStats } from '~/lib/season';
import { PAGE, TITLE } from '../constants';
import { DriverPoints } from '../DriverPoints';
import { DriverRaces } from '../DriverRaces';
import { StatTile } from '../StatTile';
import { PHOTO, STATS } from './constants';

/* A driver's season: photo, team, the figures, points by round, and every race */
export const DriverSeason = ({ stats, driver }: { stats: SeasonStats; driver: SeasonDriver }) => {
  const best = bestFinish(driver.results);

  return (
    <div className={PAGE}>
      <div className="flex flex-col gap-6">
        <BackLink href={ROUTES.standings(stats.year)}>{stats.year} Standings</BackLink>
        <div className="relative overflow-hidden rounded-xl border border-line bg-panel">
          {/* The team colour lighting the photo from behind */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `linear-gradient(to left, color-mix(in srgb, ${driver.teamColour} 32%, transparent), transparent 70%)`
            }}
          />
          <div className="relative flex items-end justify-between gap-4 pt-6 pl-5 max-sm:flex-col-reverse max-sm:items-stretch sm:pl-8">
            <Entrance className="flex min-w-0 flex-col gap-3 pb-6 max-sm:pr-5 sm:pb-8">
              <EntranceItem>
                <p className="eyebrow">{stats.year} Season</p>
              </EntranceItem>
              <EntranceItem>
                <h1 className={TITLE}>{driver.name}</h1>
              </EntranceItem>
              <EntranceItem>
                <p className="flex items-center gap-2.5 text-lg text-muted">
                  <TeamBar colour={driver.teamColour} className="h-5" />
                  {driver.team}
                </p>
              </EntranceItem>
            </Entrance>
            <DriverPhoto
              driver={driver}
              sizes="(min-width: 640px) 288px, 176px"
              className={PHOTO}
            />
          </div>
        </div>
        <dl className={STATS}>
          <StatTile label="Championship">
            {driver.position === null ? '–' : `P${driver.position}`}
          </StatTile>
          <StatTile label="Points">{formatPoints(driver.points)}</StatTile>
          <StatTile label="Wins">{driver.wins}</StatTile>
          <StatTile label="Podiums">{driver.podiums}</StatTile>
          <StatTile label="Best finish">
            {best ? (
              <>
                P{best.place}
                {best.times > 1 ? (
                  <span className="pl-2 text-base font-semibold text-muted">
                    {best.times} times
                  </span>
                ) : null}
              </>
            ) : (
              '–'
            )}
          </StatTile>
        </dl>
      </div>
      <DriverPoints driver={driver} rounds={stats.rounds} />
      <DriverRaces stats={stats} driver={driver} />
    </div>
  );
};
