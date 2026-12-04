import { cn } from '~/lib/cn';
import { CELL } from '../Classification/constants';
import { PointsHeading } from '../PointsHeading';

interface StandingsHeadProps {
  // What the table ranks: "Driver" or "Team"
  nameLabel: string;
  // Places and points gained; neither column is there when there's nothing to compare with
  showComparison: boolean;
}

/* A championship table's column headers, shared with its skeleton so the columns line up */
export const StandingsHead = ({ nameLabel, showComparison }: StandingsHeadProps) => (
  <thead className="border-b border-line eyebrow text-faint">
    <tr>
      <th scope="col" className={cn(CELL, 'w-12')}>
        Pos
      </th>
      {showComparison ? (
        <th scope="col" className={cn(CELL, 'w-11 sm:w-14')}>
          <span className="sr-only">Change</span>
        </th>
      ) : null}
      <th scope="col" className={CELL}>
        {nameLabel}
      </th>
      {showComparison ? (
        <th scope="col" className={cn(CELL, 'w-12 text-right sm:w-14')}>
          +Pts
        </th>
      ) : null}
      <th scope="col" className={cn(CELL, 'w-14 text-right sm:w-20')}>
        <PointsHeading />
      </th>
    </tr>
  </thead>
);
