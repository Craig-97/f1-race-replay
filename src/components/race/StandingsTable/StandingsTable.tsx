import { ReactNode } from 'react';
import { StandingChange } from '~/lib/season';
import { TABLE } from '../Classification/constants';
import { StandingsHead } from '../StandingsHead';
import { StandingsRow } from '../StandingsRow';

interface StandingsTableProps {
  // Names the table for screen readers
  caption: string;
  nameLabel: string;
  showChange: boolean;
  // In championship order
  rows: { key: string | number; standing: StandingChange; name: ReactNode }[];
}

/* One championship table, in the classification's panel style */
export const StandingsTable = ({ caption, nameLabel, showChange, rows }: StandingsTableProps) => (
  <div className="overflow-hidden rounded-xl border border-line bg-panel">
    <table className={TABLE}>
      <caption className="sr-only">{caption}</caption>
      <StandingsHead nameLabel={nameLabel} showChange={showChange} />
      <tbody>
        {rows.map(row => (
          <StandingsRow key={row.key} standing={row.standing} showChange={showChange}>
            {row.name}
          </StandingsRow>
        ))}
      </tbody>
    </table>
  </div>
);
