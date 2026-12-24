import { useId } from 'react';
import Link from 'next/link';
import { PlacesChange } from '~/components/ui';
import { ROUTES } from '~/constants';
import { cn } from '~/lib/cn';
import {
  formatPoints,
  placesGained,
  SeasonDriver,
  SeasonResult,
  SeasonStats,
  STATUS_LABELS
} from '~/lib/season';
import { CELL, HEADING, PANEL, PLACE, ROW, TABLE } from '../constants';

interface DriverRacesProps {
  stats: Pick<SeasonStats, 'year' | 'rounds'>;
  driver: Pick<SeasonDriver, 'results' | 'sprints'>;
}

interface RaceRowProps {
  round: number;
  href: string;
  name: string;
  isSprint: boolean;
  // null for a race they didn't enter
  result: SeasonResult | null;
}

const RaceRow = ({ round, href, name, isSprint, result }: RaceRowProps) => {
  const places = result?.status === 'finished' ? placesGained(result) : null;
  return (
    <tr className={ROW}>
      <td className={cn(CELL, 'num text-faint')}>{isSprint ? '' : round}</td>
      <th scope="row" className={cn(CELL, 'font-normal')}>
        <Link
          href={href}
          className={cn(
            'rounded-sm text-pretty decoration-faint underline-offset-4 hover:underline',
            isSprint && 'text-muted'
          )}>
          {isSprint ? (
            <>
              <span className="sr-only">{name} </span>Sprint
            </>
          ) : (
            name
          )}
        </Link>
      </th>
      {result ? (
        <>
          <td className={cn(CELL, 'num text-muted')}>{result.grid ?? '–'}</td>
          <td className={CELL}>
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  PLACE,
                  result.status !== 'finished' && 'text-sm text-muted not-italic'
                )}>
                {result.status === 'finished'
                  ? (result.position ?? '–')
                  : STATUS_LABELS[result.status]}
              </span>
              {places === null ? null : (
                <span className="max-sm:hidden">
                  <PlacesChange places={places} />
                </span>
              )}
            </span>
          </td>
          <td className={cn(CELL, 'text-right num', result.points === 0 && 'text-faint')}>
            {formatPoints(result.points)}
          </td>
        </>
      ) : (
        <td colSpan={3} className={cn(CELL, 'text-faint')}>
          Didn&rsquo;t race
        </td>
      )}
    </tr>
  );
};

/* Every Grand Prix and sprint of a driver's season: where they started, finished, and the points */
export const DriverRaces = ({ stats: { year, rounds }, driver }: DriverRacesProps) => {
  // Next.js keeps visited pages alive but hidden, so ids can't be fixed
  const id = useId();

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className={HEADING}>
        Races
      </h2>
      <div className={PANEL}>
        <table aria-labelledby={id} className={TABLE}>
          <thead className="border-b border-line eyebrow text-faint">
            <tr>
              <th scope="col" className={cn(CELL, 'w-12 sm:w-24')}>
                <abbr title="Round" className="no-underline sm:hidden">
                  R
                </abbr>
                <span className="max-sm:hidden">Round</span>
              </th>
              <th scope="col" className={CELL}>
                Race
              </th>
              <th scope="col" className={cn(CELL, 'w-13 sm:w-24')}>
                Grid
              </th>
              <th scope="col" className={cn(CELL, 'w-17 sm:w-36')}>
                Finish
              </th>
              <th scope="col" className={cn(CELL, 'w-15 text-right sm:w-28')}>
                <abbr title="Points" className="no-underline sm:hidden">
                  Pts
                </abbr>
                <span className="max-sm:hidden">Points</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rounds.flatMap(({ round, slug, name, hasSprint }, index) => {
              const race = (
                <RaceRow
                  key={round}
                  round={round}
                  href={ROUTES.race(year, slug)}
                  name={name}
                  isSprint={false}
                  result={driver.results[index]}
                />
              );
              if (!hasSprint) return [race];
              return [
                race,
                <RaceRow
                  key={`${round}-sprint`}
                  round={round}
                  href={ROUTES.raceSprint(year, slug)}
                  name={name}
                  isSprint
                  result={driver.sprints[index]}
                />
              ];
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
