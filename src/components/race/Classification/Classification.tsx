import { CSSProperties } from 'react';
import { TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { ClassificationRow, resultTime } from '~/lib/season';
import { SECTION_HEADING } from '../constants';
import { CELL, MAX_DELAY, ROW_STAGGER, WIDE_ONLY } from './constants';

/*
 * The full result: position, driver, team, laps, time or gap (DNF / DNS / DSQ for cars that
 * didn't finish) and points. Rows fade in quickly in order; static with reduced motion.
 */
export const Classification = ({ classification }: { classification: ClassificationRow[] }) => (
  <section aria-labelledby="classification" className="flex flex-col gap-5">
    <h2 id="classification" className={SECTION_HEADING}>
      Classification
    </h2>
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="border-b border-line eyebrow text-faint">
          <tr>
            <th scope="col" className={cn(CELL, 'w-12')}>
              Pos
            </th>
            <th scope="col" className={CELL}>
              Driver
            </th>
            <th scope="col" className={cn(CELL, WIDE_ONLY)}>
              Team
            </th>
            <th scope="col" className={cn(CELL, WIDE_ONLY, 'text-right')}>
              Laps
            </th>
            <th scope="col" className={cn(CELL, 'text-right')}>
              Time/Gap
            </th>
            <th scope="col" className={cn(CELL, 'text-right')}>
              {/* "Points" doesn't fit at 375px */}
              <abbr title="Points" className="no-underline sm:hidden">
                Pts
              </abbr>
              <span className="max-sm:hidden">Points</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {classification.map((row, index) => (
            <tr
              key={row.driverNumber}
              className="fade-in border-b border-line last:border-0"
              style={
                { '--fade-delay': `${Math.min(index * ROW_STAGGER, MAX_DELAY)}s` } as CSSProperties
              }>
              <td className={cn(CELL, 'font-display text-lg leading-none font-bold italic')}>
                {row.position ?? '—'}
              </td>
              <th scope="row" className={cn(CELL, 'font-normal')}>
                <span className="flex items-center gap-2 sm:gap-2.5">
                  <TeamBar colour={row.teamColour} />
                  <span className="w-8 shrink-0 font-display text-base leading-none font-bold italic sm:w-9">
                    {row.code}
                  </span>
                  {/* Surname only at 375px, so every row stays on one line (the skeleton's row height) */}
                  <span aria-hidden="true" className="text-muted sm:hidden">
                    {row.surname}
                  </span>
                  <span className="text-pretty text-muted max-sm:sr-only">{row.name}</span>
                </span>
              </th>
              <td className={cn(CELL, WIDE_ONLY, 'text-muted')}>{row.team}</td>
              <td className={cn(CELL, WIDE_ONLY, 'text-right num text-muted')}>{row.laps}</td>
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
