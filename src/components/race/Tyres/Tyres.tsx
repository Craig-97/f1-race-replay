import { CSSProperties, useId } from 'react';
import { TeamBar, TyreBadge } from '~/components/ui';
import { COMPOUND_FILL, COMPOUND_LETTER, COMPOUND_NAME } from '~/constants';
import { countTicks, stepX } from '~/lib/charts';
import { cn } from '~/lib/cn';
import { TyreHistoryRow } from '~/lib/season';
import { ChartPanel } from '../ChartPanel';
import { ResultsNote } from '../ResultsNote';
import { BAR_STAGGER, FITS_LAPS, FITS_LETTER, TYRE_BAR, TYRE_ROW } from './constants';

interface TyresProps {
  rows: TyreHistoryRow[];
  totalLaps: number;
}

const lapsLabel = (laps: number) => `${laps} ${laps === 1 ? 'lap' : 'laps'}`;

/*
 * Every driver's tyre strategy in finishing order: a segment per stint in its compound's colour,
 * with its letter and laps where they fit. The tab above is its visible title, so the heading is
 * for screen readers.
 */
export const Tyres = ({ rows, totalLaps }: TyresProps) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();
  const used = new Set(rows.flatMap(({ stints }) => stints.map(stint => stint.compound)));
  const compounds = Object.entries(COMPOUND_NAME).filter(([compound]) =>
    used.has(compound as keyof typeof COMPOUND_NAME)
  ) as [keyof typeof COMPOUND_NAME, string][];

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="sr-only">
        Tyres
      </h2>
      {used.size === 0 ? (
        <ResultsNote>Tyre data for this race isn&rsquo;t available yet.</ResultsNote>
      ) : (
        <ChartPanel>
          <ul aria-label="Compounds" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
            {compounds.map(([compound, name]) => (
              <li key={compound} className="flex items-center gap-2">
                <TyreBadge compound={compound} />
                <span aria-hidden="true">{name}</span>
              </li>
            ))}
          </ul>
          <ol className="flex flex-col gap-1.5">
            {rows.map(({ row, stints }, index) => (
              <li key={row.driverNumber} className={TYRE_ROW}>
                <span className="flex items-center gap-2 text-sm">
                  <TeamBar colour={row.teamColour} />
                  <span className="font-display text-base leading-none font-bold italic">
                    {row.code}
                  </span>
                  <span className="text-pretty text-muted max-sm:sr-only">{row.surname}</span>
                </span>
                <span className="flex items-center gap-2">
                  {stints.length > 0 ? (
                    <ol
                      className={cn('flex shrink-0 grow-in', TYRE_BAR)}
                      style={
                        {
                          width: `${(stints.at(-1)!.lastLap / totalLaps) * 100}%`,
                          '--grow-delay': `${index * BAR_STAGGER}s`
                        } as CSSProperties
                      }>
                      {stints.map(stint => {
                        const share = (stint.laps / totalLaps) * 100;
                        const text = `${COMPOUND_NAME[stint.compound]}, ${lapsLabel(stint.laps)}, laps ${stint.firstLap} to ${stint.lastLap}`;
                        return (
                          <li
                            key={stint.firstLap}
                            title={text}
                            className={cn(
                              'mr-0.5 flex min-w-0 items-center gap-1.5 rounded-[3px] px-1.5 font-display text-xs leading-none font-bold last:mr-0',
                              stint.compound === 'unknown' ? 'text-text' : 'text-bg',
                              share < FITS_LAPS && 'justify-center px-0',
                              COMPOUND_FILL[stint.compound]
                            )}
                            style={{ flex: `${stint.laps} 1 0` }}>
                            <span className="sr-only">{text}</span>
                            {share >= FITS_LETTER ? (
                              <span aria-hidden="true">{COMPOUND_LETTER[stint.compound]}</span>
                            ) : null}
                            {share >= FITS_LAPS ? (
                              <span aria-hidden="true" className="num font-medium">
                                {stint.laps}
                              </span>
                            ) : null}
                          </li>
                        );
                      })}
                    </ol>
                  ) : null}
                  {row.status === 'finished' ? null : (
                    <span className="text-xs text-faint uppercase">{row.status}</span>
                  )}
                </span>
              </li>
            ))}
          </ol>
          {/* The laps along the bottom, lined up with the bars */}
          <div aria-hidden="true" className={cn(TYRE_ROW, 'text-xs text-faint')}>
            <span>Lap</span>
            <span className="relative h-4 num">
              {countTicks(totalLaps + 1, { first: 0 }).map(tick => (
                <span
                  key={tick.at}
                  className="absolute -translate-x-1/2 first:translate-x-0"
                  style={{ left: `${stepX(tick.at, totalLaps + 1)}%` }}>
                  {tick.label}
                </span>
              ))}
            </span>
          </div>
        </ChartPanel>
      )}
    </section>
  );
};
