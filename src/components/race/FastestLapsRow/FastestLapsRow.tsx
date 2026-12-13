import { CSSProperties, Fragment } from 'react';
import { SectorTime, TeamBar, TyreBadge } from '~/components/ui';
import { cn } from '~/lib/cn';
import { FastestLapRow, formatLapGap, formatLapTime, formatTyreAge } from '~/lib/season';
import { CODE, DRIVER, MAX_DELAY, ROW_STAGGER } from '../Classification/constants';
import { LAP_CELL, NARROW_ONLY, SECOND_LINE, TYRE, WIDE_ONLY } from '../FastestLaps/constants';

const NUMBER = 'text-right num whitespace-nowrap';

interface FastestLapsRowProps {
  row: FastestLapRow;
  // Its place in the table, for the staggered fade
  index: number;
}

/* One driver's quickest lap */
export const FastestLapsRow = ({ row, index }: FastestLapsRowProps) => {
  const sectors = row.sectors.map((seconds, sector) => (
    <SectorTime
      key={sector}
      seconds={seconds}
      mark={row.fastestSectors[sector] ? 'fastest' : null}
    />
  ));
  // The gap is empty for the fastest lap, and "–" for a driver with no timed lap
  const noGap = row.time === null ? '–' : null;

  return (
    <tr
      className="fade-in border-b border-line last:border-0"
      style={{ '--fade-delay': `${Math.min(index * ROW_STAGGER, MAX_DELAY)}s` } as CSSProperties}>
      <td className={cn(LAP_CELL, 'font-display text-lg leading-none font-bold italic')}>
        {row.rank ?? '–'}
      </td>
      <th scope="row" className={cn(LAP_CELL, 'font-normal')}>
        <span className={DRIVER}>
          <TeamBar colour={row.teamColour} />
          <span className={cn(CODE, 'font-display text-base leading-none font-bold italic')}>
            {row.code}
          </span>
          <span aria-hidden="true" className={cn('text-pretty text-muted', NARROW_ONLY)}>
            {row.surname}
          </span>
          <span className="text-pretty text-muted max-lg:sr-only">{row.name}</span>
        </span>
        <span className={cn(SECOND_LINE, 'flex flex-wrap gap-x-0.5 num text-muted')}>
          <span className="sr-only">Sectors</span>
          {sectors.map((sector, number) => (
            <Fragment key={number}>
              {number > 0 ? <span aria-hidden="true">·</span> : null}
              {sector}
            </Fragment>
          ))}
        </span>
      </th>
      <td className={cn(LAP_CELL, WIDE_ONLY, NUMBER, 'text-muted')}>{row.lapNumber ?? '–'}</td>
      <td className={cn(LAP_CELL, NUMBER)}>
        <span className={cn('block', row.isFastestLap && 'text-fastest')}>
          {row.time === null ? '–' : formatLapTime(row.time)}
          {row.isFastestLap ? <span className="sr-only"> Fastest lap</span> : null}
        </span>
        {row.lapNumber === null ? null : (
          <span className={cn(SECOND_LINE, 'block font-sans text-faint')}>Lap {row.lapNumber}</span>
        )}
      </td>
      <td className={cn(LAP_CELL, WIDE_ONLY, NUMBER, 'text-muted')}>
        {row.gap === null ? noGap : formatLapGap(row.gap)}
      </td>
      {sectors.map((sector, number) => (
        <td key={number} className={cn(LAP_CELL, WIDE_ONLY, NUMBER, 'text-muted')}>
          {sector}
        </td>
      ))}
      <td className={LAP_CELL}>
        {row.compound === null ? (
          <span className="text-muted">–</span>
        ) : (
          <span className={TYRE}>
            <TyreBadge compound={row.compound} />
            {row.tyreAge === null ? null : (
              <span className={cn('whitespace-nowrap text-muted', WIDE_ONLY)}>
                {formatTyreAge(row.tyreAge)}
              </span>
            )}
          </span>
        )}
      </td>
    </tr>
  );
};
