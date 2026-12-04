import { CSSProperties, useId } from 'react';
import { TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { ClassificationRow, resultTime } from '~/lib/season';
import { ClassificationHead } from '../ClassificationHead';
import { CELL, CODE, DRIVER, MAX_DELAY, ROW_STAGGER, TABLE, WIDE_ONLY } from './constants';

/*
 * The full result: position, driver, team, laps, time or gap (DNF / DNS / DSQ for cars that
 * didn't finish) and points. Rows fade in quickly in order; static with reduced motion. The tab
 * above is its visible title, so the heading is for screen readers.
 */
export const Classification = ({ classification }: { classification: ClassificationRow[] }) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="sr-only">
        Classification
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
};
