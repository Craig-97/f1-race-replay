import { CSSProperties, Fragment, useId } from 'react';
import { PrefetchReplayLink } from '~/components/links';
import { buttonVariants, PlayIcon, ResultsNote } from '~/components/ui';
import { cn } from '~/lib/cn';
import { formatLapGap, formatLapTime, QualifyingRow } from '~/lib/season';
import { CELL, MAX_DELAY, ROW_STAGGER, TABLE, WIDE_ONLY } from '../Classification/constants';
import { QualifyingHead } from '../QualifyingHead';
import { SessionDriver } from '../SessionDriver';
import { DIVIDER, NO_TIME, TIME_CELL } from './constants';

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

// Those who took part in all three first
const EXIT_ORDER: QualifyingRow['exit'][] = [null, 'Q2', 'Q1', 'unplaced'];

interface QualifyingProps {
  rows: QualifyingRow[];
  year: number;
  // Sprint qualifying, whose parts are SQ1, SQ2 and SQ3
  sprint?: boolean;
  // Where to watch it; undefined when it can't be yet
  replay?: { sessionKey: number; href: string };
}

/*
 * Qualifying: each driver's best time in Q1, Q2 and Q3 (the quickest of each in purple) and their
 * gap to pole in the last one they ran, with a divider where each session's knocked-out drivers
 * start.
 * Phones show the last session's time only. The session switcher above is its visible title.
 */
export const Qualifying = ({ rows, year, sprint = false, replay }: QualifyingProps) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();
  // By where they went out: a penalty can place a driver among those a session behind
  const grouped = EXIT_ORDER.flatMap(exit => rows.filter(row => row.exit === exit));
  const title = sprint ? 'Sprint qualifying' : 'Qualifying';

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="sr-only">
        {title}
      </h2>
      {rows.length === 0 ? (
        <ResultsNote>{title} times for this race aren&rsquo;t available yet.</ResultsNote>
      ) : (
        <>
          {replay ? (
            <PrefetchReplayLink
              sessionKey={replay.sessionKey}
              href={replay.href}
              deferRoute
              className={cn(buttonVariants({ variant: 'primary' }), 'self-start sm:self-end')}>
              <PlayIcon />
              Watch {title.toLowerCase()} replay
            </PrefetchReplayLink>
          ) : null}
          <div className="overflow-hidden rounded-xl border border-line bg-panel">
            <table className={TABLE}>
              <QualifyingHead sprint={sprint} />
              <tbody>
                {grouped.map((row, index) => {
                  const last = row.times.findLastIndex(time => time !== null);
                  const isFirstOut = row.exit !== null && grouped[index - 1]?.exit !== row.exit;
                  return (
                    <Fragment key={row.driverNumber}>
                      {isFirstOut ? (
                        <tr className="border-b border-line">
                          <th scope="rowgroup" colSpan={7} className={DIVIDER}>
                            {row.exit === 'unplaced'
                              ? 'No place'
                              : `Out in ${sprint ? 'S' : ''}${row.exit}`}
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
                          className={cn(
                            CELL,
                            'font-display text-lg leading-none font-bold italic'
                          )}>
                          {row.position ?? '—'}
                        </td>
                        <th scope="row" className={cn(CELL, 'font-normal')}>
                          <SessionDriver driver={row} year={year} />
                        </th>
                        {last === -1 ? (
                          <>
                            <td colSpan={4} className={cn(NO_TIME, WIDE_ONLY, 'sm:pr-5')}>
                              No time
                            </td>
                            <td colSpan={2} className={cn(NO_TIME, 'sm:hidden')}>
                              No time
                            </td>
                          </>
                        ) : (
                          <>
                            {row.times.map((time, session) => (
                              <td
                                key={session}
                                className={cn(
                                  TIME_CELL,
                                  WIDE_ONLY,
                                  session !== last && 'text-muted'
                                )}>
                                <LapTime time={time} isFastest={row.fastest[session]} />
                              </td>
                            ))}
                            <td className={cn(TIME_CELL, 'sm:hidden')}>
                              <LapTime time={row.times[last]} isFastest={row.fastest[last]} />
                            </td>
                            <td className={cn(TIME_CELL, 'text-muted')}>
                              {row.gap === null ? '–' : formatLapGap(row.gap)}
                            </td>
                          </>
                        )}
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};
