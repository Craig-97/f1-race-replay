import { ReactNode } from 'react';
import { useHiddenCount } from '~/hooks';
import { byPreviousPosition, StandingChange, StandingsView } from '~/lib/season';
import { TABLE } from '../Classification/constants';
import { StandingsHead } from '../StandingsHead';
import { StandingsRow } from '../StandingsRow';

interface StandingsTableProps {
  // Names the table for screen readers
  caption: string;
  nameLabel: string;
  showComparison: boolean;
  view: StandingsView;
  // Animated changes of view so far
  moves: number;
  // In championship order after the race
  rows: { key: string | number; standing: StandingChange; name: ReactNode }[];
}

/* One championship table, in the classification's panel style */
export const StandingsTable = ({
  caption,
  nameLabel,
  showComparison,
  view,
  moves,
  rows
}: StandingsTableProps) => {
  const hiddenCount = useHiddenCount();
  const ordered =
    view === 'before' ? rows.toSorted((a, b) => byPreviousPosition(a.standing, b.standing)) : rows;

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
      <table className={TABLE}>
        <caption className="sr-only">{caption}</caption>
        <StandingsHead nameLabel={nameLabel} showComparison={showComparison} />
        {/* Fresh rows after the page was hidden, in case that cut off a reshuffle */}
        <tbody key={hiddenCount}>
          {ordered.map(row => (
            <StandingsRow
              key={row.key}
              standing={row.standing}
              showComparison={showComparison}
              view={view}
              moves={moves}>
              {row.name}
            </StandingsRow>
          ))}
        </tbody>
      </table>
    </div>
  );
};
