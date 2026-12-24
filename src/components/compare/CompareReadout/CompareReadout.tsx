import { SeriesKey } from '~/components/charts';
import { cn } from '~/lib/cn';

interface CompareReadoutProps {
  // Where the values are from: "Lap 12", or how to read some
  caption: string;
  columns: string[];
  rows: { id: string; code: string; colour: string; dashed: boolean; values: string[] }[];
}

/* The values under a comparison's cursor, a row per driver; "–" for one there isn't */
export const CompareReadout = ({ caption, columns, rows }: CompareReadoutProps) => (
  <table className="w-full max-w-2xl table-fixed text-left text-sm">
    <caption className="pb-2 text-left text-pretty text-muted">{caption}</caption>
    {/* Tighter than the other tables' headers, so four fit a phone */}
    <thead className="font-display text-xs font-semibold tracking-wide text-faint uppercase">
      <tr>
        <th scope="col" className="w-16 pb-1 sm:w-20">
          <span className="sr-only">Driver</span>
        </th>
        {columns.map(column => (
          <th key={column} scope="col" className="pb-1 text-right">
            {column}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {rows.map(({ id, code, colour, dashed, values }) => (
        <tr key={id}>
          <th scope="row" className="py-0.5 font-display text-base font-bold italic">
            <span className="flex items-center gap-2">
              <SeriesKey colour={colour} dashed={dashed} />
              {code}
            </span>
          </th>
          {values.map((value, index) => (
            <td
              key={columns[index]}
              className={cn('py-0.5 text-right num', value === '–' && 'text-faint')}>
              {value}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);
