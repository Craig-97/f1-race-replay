import { cn } from '~/lib/cn';
import { LAP_CELL, WIDE_ONLY } from '../FastestLaps/constants';

const SECTORS = ['S1', 'S2', 'S3'];

/* The fastest laps table's column headers, shared with its skeleton so the columns line up */
export const FastestLapsHead = () => (
  <thead className="border-b border-line eyebrow text-faint">
    <tr>
      <th scope="col" className={cn(LAP_CELL, 'w-11 lg:w-12')}>
        Pos
      </th>
      <th scope="col" className={LAP_CELL}>
        Driver
      </th>
      <th scope="col" className={cn(LAP_CELL, WIDE_ONLY, 'w-16 text-right')}>
        Lap
      </th>
      <th scope="col" className={cn(LAP_CELL, 'w-19 text-right lg:w-24')}>
        Time
      </th>
      <th scope="col" className={cn(LAP_CELL, WIDE_ONLY, 'w-22 text-right')}>
        Gap
      </th>
      {SECTORS.map(sector => (
        <th key={sector} scope="col" className={cn(LAP_CELL, WIDE_ONLY, 'w-22 text-right')}>
          {sector}
        </th>
      ))}
      {/* Wide enough for the badge and "12 laps" from lg, the badge alone below it */}
      <th scope="col" className={cn(LAP_CELL, 'w-12.5 lg:w-34')}>
        Tyre
      </th>
    </tr>
  </thead>
);
