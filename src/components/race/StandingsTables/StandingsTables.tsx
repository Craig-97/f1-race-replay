'use client';

import { useId } from 'react';
import { SegmentedControl, TeamBar } from '~/components/ui';
import { useFadingSwitch } from '~/hooks';
import { RaceStandings } from '~/lib/season';
import { DRIVER } from '../Classification/constants';
import { DriverStandingName } from '../DriverStandingName';
import { ResultsNote } from '../ResultsNote';
import { StandingsPanel } from '../StandingsPanel';
import { StandingsTable } from '../StandingsTable';
import { comparisonLine } from './comparisonLine';
import { STANDINGS_GRID, STANDINGS_SWITCH } from './constants';

type Championship = 'drivers' | 'teams';

const CHAMPIONSHIPS: { value: Championship; label: string }[] = [
  { value: 'drivers', label: 'Drivers' },
  { value: 'teams', label: 'Constructors' }
];

const NO_STANDINGS = <ResultsNote>Standings for this race aren&rsquo;t available yet.</ResultsNote>;

interface StandingsTablesProps {
  standings: RaceStandings;
  raceName: string;
}

/*
 * Both championships after the race: side by side from lg, one at a time below it, picked with a
 * switch. The tab above is its visible title, so the heading is for screen readers.
 */
export const StandingsTables = ({ standings, raceName }: StandingsTablesProps) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();
  const { selected, entering, select } = useFadingSwitch<Championship>('drivers');
  const { drivers, teams, previousRound } = standings;
  const showChange = previousRound !== null;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <h2 id={id} className="sr-only">
        Championship
      </h2>
      {drivers || teams ? (
        <>
          <SegmentedControl
            aria-label="Championship table"
            value={selected}
            onValueChange={select}
            options={CHAMPIONSHIPS}
            fullWidth
            className={STANDINGS_SWITCH}
          />
          <p className="text-sm text-pretty text-muted">{comparisonLine(standings)}</p>
          <div className={STANDINGS_GRID}>
            <StandingsPanel
              title="Drivers"
              isSelected={selected === 'drivers'}
              isEntering={entering === 'drivers'}>
              {drivers ? (
                <StandingsTable
                  caption={`Drivers’ championship after the ${raceName}`}
                  nameLabel="Driver"
                  showChange={showChange}
                  rows={drivers.map(driver => ({
                    key: driver.driverNumber,
                    standing: driver,
                    name: <DriverStandingName driver={driver} />
                  }))}
                />
              ) : (
                NO_STANDINGS
              )}
            </StandingsPanel>
            <StandingsPanel
              title="Constructors"
              isSelected={selected === 'teams'}
              isEntering={entering === 'teams'}>
              {teams ? (
                <StandingsTable
                  caption={`Constructors’ championship after the ${raceName}`}
                  nameLabel="Team"
                  showChange={showChange}
                  rows={teams.map(team => ({
                    key: team.team,
                    standing: team,
                    name: (
                      <span className={DRIVER}>
                        <TeamBar colour={team.teamColour} />
                        <span className="text-pretty">{team.team}</span>
                      </span>
                    )
                  }))}
                />
              ) : (
                NO_STANDINGS
              )}
            </StandingsPanel>
          </div>
        </>
      ) : (
        NO_STANDINGS
      )}
    </section>
  );
};
