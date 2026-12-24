import { cn } from '~/lib/cn';
import { CELL, WIDE_ONLY } from '../Classification/constants';
import { PointsHeading } from '../PointsHeading';

/* The classification's column headers, shared with its skeleton so the columns line up */
export const ClassificationHead = () => (
  <thead className="border-b border-line eyebrow text-faint">
    <tr>
      <th scope="col" className={cn(CELL, 'w-12')}>
        Pos
      </th>
      <th scope="col" className={CELL}>
        Driver
      </th>
      <th scope="col" className={cn(CELL, WIDE_ONLY)}>
        Team
      </th>
      <th scope="col" className={cn(CELL, WIDE_ONLY)}>
        Grid
      </th>
      <th scope="col" className={cn(CELL, WIDE_ONLY, 'text-right')}>
        Laps
      </th>
      <th scope="col" className={cn(CELL, 'text-right')}>
        Time/Gap
      </th>
      <th scope="col" className={cn(CELL, 'text-right')}>
        <PointsHeading />
      </th>
    </tr>
  </thead>
);
