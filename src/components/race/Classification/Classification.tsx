import { CSSProperties, useId } from 'react';
import { DriverLink, PlacesChange, TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { ClassificationRow, placesGained, resultTime } from '~/lib/season';
import { ClassificationHead } from '../ClassificationHead';
import {
  CELL,
  CODE,
  DRIVER,
  GRID_LINE,
  MAX_DELAY,
  ROW_STAGGER,
  TABLE,
  WIDE_ONLY
} from './constants';

interface ClassificationProps {
  classification: ClassificationRow[];
  // The season the drivers' links go to
  year: number;
  // Hidden, as the tab above is its visible title
  title?: string;
}

/* "8" and the places made up from there; "–" for a pit-lane start or a grid OpenF1 lacks */
const Grid = ({ row }: { row: ClassificationRow }) => {
  const places = placesGained(row);
  return (
    <>
      {row.grid ?? '–'}
      {places === null ? null : <PlacesChange places={places} className="ml-2" />}
    </>
  );
};

/*
 * The full result: position, driver, team, grid place, laps, time or gap (DNF / DNS / DSQ for cars that
 * didn't finish) and points. Rows fade in quickly in order; static with reduced motion. The tab
 * above is its visible title, so the heading is for screen readers.
 */
export const Classification = ({
  classification,
  year,
  title = 'Classification'
}: ClassificationProps) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="sr-only">
        {title}
      </h2>
      <div className="overflow-hidden rounded-xl border border-line bg-panel">
        <table className={TABLE}>
          <ClassificationHead />
          <tbody>
            {classification.map((row, index) => (
              <tr
                key={row.driverNumber}
                className="fade-in border-b border-line last:border-0"
                style={
                  {
                    '--fade-delay': `${Math.min(index * ROW_STAGGER, MAX_DELAY)}s`
                  } as CSSProperties
                }>
                <td className={cn(CELL, 'font-display text-lg leading-none font-bold italic')}>
                  {row.position ?? '—'}
                </td>
                <th scope="row" className={cn(CELL, 'font-normal')}>
                  <span className={DRIVER}>
                    <TeamBar colour={row.teamColour} />
                    <span
                      className={cn(CODE, 'font-display text-base leading-none font-bold italic')}>
                      {row.code}
                    </span>
                    {/* Surname and grid at 375px, on two lines; the full name from sm */}
                    <DriverLink year={year} code={row.code} className="text-pretty text-muted">
                      <span aria-hidden="true" className="sm:hidden">
                        {row.surname}
                      </span>
                      <span className="max-sm:sr-only">{row.name}</span>
                    </DriverLink>
                  </span>
                  <span className={cn(GRID_LINE, 'text-faint')}>
                    Grid{' '}
                    <span className="num">
                      <Grid row={row} />
                    </span>
                  </span>
                </th>
                <td className={cn(CELL, WIDE_ONLY, 'text-muted')}>{row.team}</td>
                <td className={cn(CELL, WIDE_ONLY, 'num whitespace-nowrap text-muted')}>
                  <Grid row={row} />
                </td>
                <td className={cn(CELL, WIDE_ONLY, 'text-right num text-muted')}>
                  {/* OpenF1 has no laps for a car disqualified after the flag */}
                  {row.status === 'dsq' && row.laps === 0 ? '–' : row.laps}
                </td>
                <td
                  className={cn(
                    CELL,
                    'text-right num whitespace-nowrap',
                    row.status !== 'finished' && 'text-muted'
                  )}>
                  {resultTime(row)}
                </td>
                <td className={cn(CELL, 'text-right num', row.points === 0 && 'text-muted')}>
                  {row.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
