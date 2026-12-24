import { CSSProperties, useId } from 'react';
import { ResultsNote } from '~/components/ui';
import { cn } from '~/lib/cn';
import { formatLapGap, formatLapTime, PracticeRow } from '~/lib/season';
import {
  CELL,
  GRID_LINE,
  MAX_DELAY,
  ROW_STAGGER,
  TABLE,
  WIDE_ONLY
} from '../Classification/constants';
import { PracticeHead } from '../PracticeHead';
import { TIME_CELL } from '../Qualifying/constants';
import { SessionDriver } from '../SessionDriver';

interface PracticeProps {
  rows: PracticeRow[];
  year: number;
  // "Practice 1"
  title: string;
}

/*
 * A practice session: each driver's best time (the quickest in purple), gap to the quickest and
 * laps (under the driver on phones). The session switcher above is its visible title.
 */
export const Practice = ({ rows, year, title }: PracticeProps) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="sr-only">
        {title}
      </h2>
      {rows.length === 0 ? (
        <ResultsNote>There are no {title} times for this race.</ResultsNote>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-panel">
          <table className={TABLE}>
            <PracticeHead />
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.driverNumber}
                  className="fade-in border-b border-line last:border-0"
                  style={
                    {
                      '--fade-delay': `${Math.min(index * ROW_STAGGER, MAX_DELAY)}s`
                    } as CSSProperties
                  }>
                  <td className={cn(CELL, 'font-display text-lg leading-none font-bold italic')}>
                    {row.time === null ? '—' : (row.position ?? '—')}
                  </td>
                  <th scope="row" className={cn(CELL, 'font-normal')}>
                    <SessionDriver driver={row} year={year} />
                    <span className={cn(GRID_LINE, 'text-faint')}>
                      <span className="num">{row.laps}</span> {row.laps === 1 ? 'lap' : 'laps'}
                    </span>
                  </th>
                  {row.time === null ? (
                    <td colSpan={2} className={cn(CELL, 'text-right text-faint max-sm:pr-5')}>
                      No time
                    </td>
                  ) : (
                    <>
                      <td className={cn(TIME_CELL, row.gap === null && 'text-fastest')}>
                        {formatLapTime(row.time)}
                        {row.gap === null ? <span className="sr-only"> (fastest)</span> : null}
                      </td>
                      <td className={cn(TIME_CELL, 'text-muted max-sm:pr-5')}>
                        {row.gap === null ? '–' : formatLapGap(row.gap)}
                      </td>
                    </>
                  )}
                  <td className={cn(TIME_CELL, WIDE_ONLY, 'text-muted')}>{row.laps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
