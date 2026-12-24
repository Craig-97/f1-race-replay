import { ReactNode, useId } from 'react';
import { TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { formatPoints } from '~/lib/season';
import { CELL, HEADING, PANEL, PLACE, ROW, TABLE } from '../constants';

export interface SeasonTableRow {
  key: string;
  position: number | null;
  colour: string;
  name: ReactNode;
  // One for each of `counts`
  counts: number[];
  points: number;
}

interface SeasonTableProps {
  title: string;
  // What it ranks: "Driver" or "Team"
  nameLabel: string;
  // The columns between the name and the points: "Wins", "Podiums"
  counts: string[];
  rows: SeasonTableRow[];
  className?: string;
}

/* One championship: place, driver or team, wins (and podiums) and points */
export const SeasonTable = ({ title, nameLabel, counts, rows, className }: SeasonTableProps) => {
  // Next.js keeps visited pages alive but hidden, so ids can't be fixed
  const id = useId();

  return (
    <section aria-labelledby={id} className={cn('flex flex-col gap-4', className)}>
      <h2 id={id} className={HEADING}>
        {title}
      </h2>
      <div className={PANEL}>
        <table aria-labelledby={id} className={TABLE}>
          <thead className="border-b border-line eyebrow text-faint">
            <tr>
              <th scope="col" className={cn(CELL, 'w-13')}>
                Pos
              </th>
              <th scope="col" className={CELL}>
                {nameLabel}
              </th>
              {counts.map(count => (
                <th key={count} scope="col" className={cn(CELL, 'w-14 text-right sm:w-24')}>
                  <CountHeading label={count} />
                </th>
              ))}
              <th scope="col" className={cn(CELL, 'w-17 text-right sm:w-24')}>
                <CountHeading label="Points" />
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.key} className={ROW}>
                <td className={cn(CELL, PLACE)}>{row.position ?? '–'}</td>
                <th scope="row" className={cn(CELL, 'font-normal')}>
                  <span className="flex items-center gap-2.5">
                    <TeamBar colour={row.colour} />
                    {row.name}
                  </span>
                </th>
                {row.counts.map((count, index) => (
                  <td
                    key={counts[index]}
                    className={cn(CELL, 'text-right num', count === 0 && 'text-faint')}>
                    {count}
                  </td>
                ))}
                <td className={cn(CELL, 'text-right num')}>{formatPoints(row.points)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const SHORT: Record<string, string> = { Wins: 'Win', Podiums: 'Pod', Points: 'Pts' };

/* A number column's header, short at 375px */
const CountHeading = ({ label }: { label: string }) => (
  <>
    <abbr title={label} className="no-underline sm:hidden">
      {SHORT[label]}
    </abbr>
    <span className="max-sm:hidden">{label}</span>
  </>
);
