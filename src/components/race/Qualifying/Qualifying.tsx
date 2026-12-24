import { CSSProperties, Fragment, useId } from 'react';
import { DriverLink, TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { formatLapGap, formatLapTime, QualifyingRow } from '~/lib/season';
import {
  CELL,
  CODE,
  DRIVER,
  MAX_DELAY,
  ROW_STAGGER,
  TABLE,
  WIDE_ONLY
} from '../Classification/constants';
import { QualifyingHead } from '../QualifyingHead';
import { ResultsNote } from '../ResultsNote';
import { DIVIDER, TIME_CELL } from './constants';

interface LapProps {
  time: number | null;
  isFastest: boolean;
}

/* A session's best time, purple when it was the quickest of all */
const LapTime = ({ time, isFastest }: LapProps) => {
  if (time === null) return <span className="text-faint">–</span>;
  return (
    <span className={cn(isFastest && 'text-fastest')}>
      {formatLapTime(time)}
      {isFastest ? <span className="sr-only"> (fastest)</span> : null}
    </span>
  );
};

/*
 * Qualifying: each driver's best time in Q1, Q2 and Q3 (the quickest of each in purple) and their
 * gap to pole in the last one they ran, with a divider where each session's knocked-out drivers
 * start.
 * Phones show the last session's time only. The tab above is its visible title.
 */
export const Qualifying = ({ rows, year }: { rows: QualifyingRow[]; year: number }) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="sr-only">
        Qualifying
      </h2>
      {rows.length === 0 ? (
        <ResultsNote>Qualifying times for this race aren&rsquo;t available yet.</ResultsNote>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-panel">
          <table className={TABLE}>
            <QualifyingHead />
            <tbody>
              {rows.map((row, index) => {
                const last = row.times.findLastIndex(time => time !== null);
                const isFirstOut = row.exit !== null && rows[index - 1]?.exit !== row.exit;
                return (
                  <Fragment key={row.driverNumber}>
                    {isFirstOut ? (
                      <tr className="border-b border-line">
                        <th scope="rowgroup" colSpan={7} className={DIVIDER}>
                          {row.exit === 'unplaced' ? 'No place' : `Out in ${row.exit}`}
                        </th>
                      </tr>
                    ) : null}
                    <tr
                      className="fade-in border-b border-line last:border-0"
                      style={
                        {
                          '--fade-delay': `${Math.min(index * ROW_STAGGER, MAX_DELAY)}s`
                        } as CSSProperties
                      }>
                      <td
                        className={cn(CELL, 'font-display text-lg leading-none font-bold italic')}>
                        {row.position ?? '—'}
                      </td>
                      <th scope="row" className={cn(CELL, 'font-normal')}>
                        <span className={DRIVER}>
                          <TeamBar colour={row.teamColour} />
                          <span
                            className={cn(
                              CODE,
                              'font-display text-base leading-none font-bold italic'
                            )}>
                            {row.code}
                          </span>
                          <DriverLink
                            year={year}
                            code={row.code}
                            className="text-pretty text-muted">
                            <span aria-hidden="true" className="sm:hidden">
                              {row.surname}
                            </span>
                            <span className="max-sm:sr-only">{row.name}</span>
                          </DriverLink>
                        </span>
                      </th>
                      {row.times.map((time, session) => (
                        <td
                          key={session}
                          className={cn(TIME_CELL, WIDE_ONLY, session !== last && 'text-muted')}>
                          <LapTime time={time} isFastest={row.fastest[session]} />
                        </td>
                      ))}
                      <td className={cn(TIME_CELL, 'sm:hidden')}>
                        <LapTime
                          time={row.times[last] ?? null}
                          isFastest={row.fastest[last] ?? false}
                        />
                      </td>
                      <td className={cn(TIME_CELL, 'text-muted')}>
                        {row.gap === null ? '–' : formatLapGap(row.gap)}
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
