import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';
import { CELL, CODE, DRIVER, TABLE } from '../Classification/constants';
import { SECTION_HEADING } from '../constants';
import { StandingsHead } from '../StandingsHead';
import {
  STANDINGS_CONTROLS,
  STANDINGS_GRID,
  STANDINGS_LINE,
  STANDINGS_PANEL,
  STANDINGS_PANEL_HEADING,
  STANDINGS_SWITCH
} from '../StandingsTables/constants';

// A full grid and its teams; below lg only the drivers show, as when the tables arrive
const PANELS = [
  { title: 'Drivers', nameLabel: 'Driver', rows: 22, className: '' },
  { title: 'Constructors', nameLabel: 'Team', rows: 11, className: 'max-lg:hidden' }
];

// One line of its text's style, so a row is exactly as tall as a real one
const LINE = 'h-lh';

/*
 * The Championship tab's layout while the standings stream in: the switch below lg, the line
 * about the comparison beside Before / After, and the real tables with a placeholder in each cell.
 */
export const ChampionshipSkeleton = () => (
  <section aria-busy="true" className="flex flex-col gap-5">
    <h2 className="sr-only">Championship</h2>
    {/* The switch's height: its segments, padding and border */}
    <Skeleton className={cn('h-11.5 w-full rounded-lg', STANDINGS_SWITCH)} />
    <div className={STANDINGS_CONTROLS}>
      <div className={STANDINGS_LINE}>
        <Skeleton className={cn(LINE, 'w-full max-w-64')} />
      </div>
      {/* Before / After: as tall as the switch, and its two segments wide */}
      <Skeleton className="h-11.5 w-40 shrink-0 rounded-lg" />
    </div>
    <div className={STANDINGS_GRID}>
      {PANELS.map(panel => (
        <div key={panel.title} className={cn(STANDINGS_PANEL, panel.className)}>
          <h3 className={cn(SECTION_HEADING, STANDINGS_PANEL_HEADING)}>{panel.title}</h3>
          <div className="overflow-hidden rounded-xl border border-line bg-panel">
            <table aria-hidden="true" className={TABLE}>
              <StandingsHead nameLabel={panel.nameLabel} showComparison />
              <tbody>
                {Array.from({ length: panel.rows }, (_, index) => (
                  <tr key={index} className="border-b border-line last:border-0">
                    <td className={CELL}>
                      <Skeleton className={cn(LINE, 'w-5')} />
                    </td>
                    <td className={CELL}>
                      <Skeleton className={cn(LINE, 'w-6')} />
                    </td>
                    <td className={CELL}>
                      <span className={DRIVER}>
                        <Skeleton className="h-4 w-1" />
                        {panel.nameLabel === 'Driver' ? (
                          <span className={CODE}>
                            <Skeleton className="h-4 w-full" />
                          </span>
                        ) : null}
                        {/* Surname or a short team name at 375px, the full name from sm up */}
                        <Skeleton className={cn(LINE, 'w-20 sm:w-28')} />
                      </span>
                    </td>
                    <td className={CELL}>
                      <Skeleton className={cn(LINE, 'ml-auto w-6')} />
                    </td>
                    <td className={CELL}>
                      <Skeleton className={cn(LINE, 'ml-auto w-7')} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  </section>
);
