import { cn } from '~/lib/cn';
import { CELL } from '../Classification/constants';
import { PointsHeading } from '../PointsHeading';

interface StandingsHeadProps {
  // What the table ranks: "Driver" or "Team"
  nameLabel: string;
  // Places gained or lost; not there when there's nothing to compare with
  showChange: boolean;
}

/* A championship table's column headers, shared with its skeleton so the columns line up */
export const StandingsHead = ({ nameLabel, showChange }: StandingsHeadProps) => (
  <thead className="border-b border-line eyebrow text-faint">
    <tr>
      <th scope="col" className={cn(CELL, 'w-12')}>
        Pos
      </th>
      {showChange ? (
        <th scope="col" className={cn(CELL, 'w-14')}>
          <span className="sr-only">Change</span>
        </th>
      ) : null}
      <th scope="col" className={CELL}>
        {nameLabel}
      </th>
      <th scope="col" className={cn(CELL, 'w-14 text-right')}>
        +Pts
      </th>
      <th scope="col" className={cn(CELL, 'w-14 text-right sm:w-20')}>
        <PointsHeading />
      </th>
    </tr>
  </thead>
);
