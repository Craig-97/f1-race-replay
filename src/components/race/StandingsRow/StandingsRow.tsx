import { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { STANDINGS_REORDER_SPRING } from '~/constants';
import { cn } from '~/lib/cn';
import { formatPoints, standingChange, StandingChange, StandingsView } from '~/lib/season';
import { CELL } from '../Classification/constants';
import { StandingsChange } from '../StandingsChange';
import { gainMotion } from './gainMotion';

interface StandingsRowProps {
  standing: StandingChange;
  showComparison: boolean;
  view: StandingsView;
  // Animated changes of view so far; the row only slides when this changes
  moves: number;
  // Who the row is: the driver or the team
  children: ReactNode;
}

/* "+25", or "–" for a weekend without points */
const gainLabel = (points: number) => {
  if (points === 0) return '–';
  return points > 0 ? `+${formatPoints(points)}` : formatPoints(points);
};

/*
 * One championship position, before or after the race. It slides to its other place when the view
 * changes, over the rows it overtakes; what the weekend changed only shows after it.
 */
export const StandingsRow = ({
  standing,
  showComparison,
  view,
  moves,
  children
}: StandingsRowProps) => {
  const reduceMotion = useReducedMotion();
  const isBefore = view === 'before';
  const position = isBefore ? standing.previousPosition : standing.position;
  // No earlier standing: nothing scored yet
  const points = isBefore ? (standing.previousPoints ?? 0) : standing.points;
  // Arming for the autoplay (no move yet) puts Before up at once
  const gains = gainMotion({ hidden: isBefore, instant: moves === 0 || Boolean(reduceMotion) });

  return (
    <motion.tr
      layout="position"
      layoutDependency={moves}
      transition={STANDINGS_REORDER_SPRING}
      className={cn(
        'border-b border-line bg-row last:border-0',
        standingChange(standing).kind === 'up' && 'relative z-10'
      )}>
      <td className={cn(CELL, 'font-display text-lg leading-none font-bold italic')}>
        {position ?? '–'}
      </td>
      {showComparison ? (
        <td className={CELL}>
          <motion.div aria-hidden={isBefore} {...gains}>
            <StandingsChange standing={standing} />
          </motion.div>
        </td>
      ) : null}
      <th scope="row" className={cn(CELL, 'font-normal')}>
        {children}
      </th>
      {showComparison ? (
        <td
          className={cn(
            CELL,
            'text-right num whitespace-nowrap',
            standing.pointsGained === 0 && 'text-faint'
          )}>
          <motion.div aria-hidden={isBefore} {...gains}>
            {gainLabel(standing.pointsGained)}
          </motion.div>
        </td>
      ) : null}
      <td className={cn(CELL, 'text-right num')}>{formatPoints(points)}</td>
    </motion.tr>
  );
};
