import { cn } from '~/lib/cn';
import { CELL, WIDE_ONLY } from '../Classification/constants';

/* The qualifying table's column headers, shared with its skeleton so the columns line up */
export const QualifyingHead = ({ sprint = false }: { sprint?: boolean }) => (
  <thead className="border-b border-line eyebrow text-faint">
    <tr>
      <th scope="col" className={cn(CELL, 'w-12')}>
        Pos
      </th>
      <th scope="col" className={CELL}>
        Driver
      </th>
      {['Q1', 'Q2', 'Q3'].map(session => (
        <th key={session} scope="col" className={cn(CELL, WIDE_ONLY, 'text-right')}>
          {sprint ? `S${session}` : session}
        </th>
      ))}
      <th scope="col" className={cn(CELL, 'text-right sm:hidden')}>
        Time
      </th>
      <th scope="col" className={cn(CELL, 'text-right')}>
        {/* On one line on phones, so the row is as tall as its skeleton's */}
        <span className="sm:hidden">Gap</span>
        <span className="max-sm:hidden">To pole</span>
      </th>
    </tr>
  </thead>
);
