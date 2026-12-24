'use client';

import { useState } from 'react';
import { HighlightChart } from '~/components/charts';
import { DriverLink, SegmentedControl, SegmentedOption } from '~/components/ui';
import { countTicks, niceTicks, spacedLabels } from '~/lib/charts';
import { championshipSeries, formatPoints, SeasonStats } from '~/lib/season';
import { CHART_HEIGHT } from '../constants';
import { SeasonTable } from '../SeasonTable';

type Championship = 'drivers' | 'teams';

const OPTIONS: SegmentedOption<Championship>[] = [
  { value: 'drivers', label: 'Drivers' },
  { value: 'teams', label: 'Constructors' }
];

/*
 * Both championships: the points of the one picked, round by round, above the two tables. Below lg
 * the table of the other one is hidden.
 */
export const SeasonCharts = ({ stats }: { stats: SeasonStats }) => {
  const [shown, setShown] = useState<Championship>('drivers');
  const { year, rounds, drivers, teams } = stats;
  const series = championshipSeries(stats)[shown];
  // From the start of the season, before the first round
  const steps = rounds.length + 1;
  const most = Math.max(1, ...series.flatMap(({ values }) => values.map(value => value ?? 0)));
  const domain = { min: 0, max: most };

  return (
    <div className="flex flex-col gap-8 sm:gap-10">
      <div className="flex flex-col gap-4">
        <SegmentedControl
          aria-label="Championship"
          value={shown}
          onValueChange={setShown}
          options={OPTIONS}
          fullWidth
          className="w-full sm:w-80"
        />
        <section
          aria-label={`${shown === 'drivers' ? 'Drivers’' : 'Constructors’'} points by round`}
          className="rounded-xl border border-line bg-panel p-4 sm:p-6">
          <HighlightChart
            // A line picked among the drivers means nothing among the teams
            key={shown}
            legendLabel={shown === 'drivers' ? 'Drivers' : 'Constructors'}
            hint={`Points after each round. Pick a ${shown === 'drivers' ? 'driver' : 'team'} to follow their season.`}
            series={series}
            steps={steps}
            domain={domain}
            xTicks={countTicks(steps, { first: 0 })}
            yTicks={niceTicks(domain, { count: 5 })}
            labels={shown === 'drivers' ? 'codes' : 'names'}
            endLabels={spacedLabels(series, domain)}
            describe={(line, step) => {
              const at = step ?? steps - 1;
              const points = line.values[at];
              const when = at === 0 ? 'at the start' : `after round ${at}, ${rounds[at - 1].name}`;
              return (
                <>
                  <span className="font-semibold text-text">{line.name}</span>
                  {points === null ? null : ` · ${formatPoints(points)} points ${when}`}
                </>
              );
            }}
            className={CHART_HEIGHT}
          />
        </section>
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SeasonTable
          title="Drivers"
          nameLabel="Driver"
          counts={['Wins', 'Podiums']}
          className={shown === 'drivers' ? undefined : 'max-lg:hidden'}
          rows={drivers.map(driver => ({
            key: driver.code,
            position: driver.position,
            colour: driver.teamColour,
            name: (
              <DriverLink year={year} code={driver.code} className="text-pretty">
                <span aria-hidden="true" className="sm:hidden">
                  {driver.surname}
                </span>
                <span className="max-sm:sr-only">{driver.name}</span>
              </DriverLink>
            ),
            counts: [driver.wins, driver.podiums],
            points: driver.points
          }))}
        />
        <SeasonTable
          title="Constructors"
          nameLabel="Team"
          counts={['Wins']}
          className={shown === 'teams' ? undefined : 'max-lg:hidden'}
          rows={teams.map(team => ({
            key: team.team,
            position: team.position,
            colour: team.teamColour,
            name: <span className="text-pretty">{team.team}</span>,
            counts: [team.wins],
            points: team.points
          }))}
        />
      </div>
    </div>
  );
};
