import { ReactNode } from 'react';
import { cn } from '~/lib/cn';
import { formatPoints, StandingChange } from '~/lib/season';
import { CELL } from '../Classification/constants';
import { StandingsChange } from '../StandingsChange';

interface StandingsRowProps {
  standing: StandingChange;
  showChange: boolean;
  // Who the row is: the driver or the team
  children: ReactNode;
}

/* "+25", or "–" for a weekend without points */
const gainLabel = (points: number) => {
  if (points === 0) return '–';
  return points > 0 ? `+${formatPoints(points)}` : formatPoints(points);
};

/* One championship position */
export const StandingsRow = ({ standing, showChange, children }: StandingsRowProps) => (
  <tr className="border-b border-line last:border-0">
    <td className={cn(CELL, 'font-display text-lg leading-none font-bold italic')}>
      {standing.position ?? '–'}
    </td>
    {showChange ? (
      <td className={CELL}>
        <StandingsChange standing={standing} />
      </td>
    ) : null}
    <th scope="row" className={cn(CELL, 'font-normal')}>
      {children}
    </th>
    <td
      className={cn(
        CELL,
        'text-right num whitespace-nowrap',
        standing.pointsGained === 0 && 'text-faint'
      )}>
      {gainLabel(standing.pointsGained)}
    </td>
    <td className={cn(CELL, 'text-right num')}>{formatPoints(standing.points)}</td>
  </tr>
);
