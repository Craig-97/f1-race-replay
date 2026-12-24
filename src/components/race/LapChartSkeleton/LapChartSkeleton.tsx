import { Skeleton } from '~/components/ui';
import { cn } from '~/lib/cn';
import { ChartPanel } from '../ChartPanel';
import { LAP_CHART_HEIGHT } from '../LapChart/constants';

// A full grid
const DRIVERS = 20;

/* The lap chart's layout while it streams in: its hint, the plot and the drivers' buttons */
export const LapChartSkeleton = () => (
  <section aria-busy="true">
    <h2 className="sr-only">Lap chart</h2>
    <ChartPanel>
      <div className="flex min-h-10 items-center">
        <Skeleton className="h-5 w-full max-w-96" />
      </div>
      <Skeleton className={cn('w-full', LAP_CHART_HEIGHT)} />
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: DRIVERS }, (_, index) => (
          <Skeleton key={index} className="h-8 w-17" />
        ))}
      </div>
    </ChartPanel>
  </section>
);
