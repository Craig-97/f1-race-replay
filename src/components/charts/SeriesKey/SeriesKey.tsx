import { ChartSeries } from '~/lib/charts';
import { DASH } from '../ChartFrame/constants';

/* A short piece of a series' line, beside its name */
export const SeriesKey = ({ colour, dashed }: Pick<ChartSeries, 'colour' | 'dashed'>) => (
  <svg aria-hidden="true" viewBox="0 0 18 4" className="h-1 w-4.5 shrink-0">
    <path
      d="M1 2h16"
      stroke={colour}
      strokeWidth="3"
      strokeDasharray={dashed ? DASH : undefined}
      strokeLinecap={dashed ? 'butt' : 'round'}
    />
  </svg>
);
