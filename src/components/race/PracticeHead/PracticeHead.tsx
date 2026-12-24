import { cn } from '~/lib/cn';
import { CELL, WIDE_ONLY } from '../Classification/constants';

/*
 * The practice table's column headers, shared with its skeleton so the columns
 * line up. Gap is the last one on phones, so it takes the edge's padding there
 */
export const PracticeHead = () => (
  <thead className="border-b border-line eyebrow text-faint">
    <tr>
      <th scope="col" className={cn(CELL, 'w-12')}>
        Pos
      </th>
      <th scope="col" className={CELL}>
        Driver
      </th>
      <th scope="col" className={cn(CELL, 'text-right')}>
        Time
      </th>
      <th scope="col" className={cn(CELL, 'text-right max-sm:pr-5')}>
        Gap
      </th>
      <th scope="col" className={cn(CELL, WIDE_ONLY, 'text-right')}>
        Laps
      </th>
    </tr>
  </thead>
);
