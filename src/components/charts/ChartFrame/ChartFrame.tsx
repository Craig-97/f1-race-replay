import { ReactNode } from 'react';
import { ChartDomain, ChartSeries, ChartTick, linePath, stepX, valueY } from '~/lib/charts';
import { cn } from '~/lib/cn';
import { DASH, PLOT, PLOT_RIGHT } from './constants';

interface ChartFrameProps {
  series: ChartSeries[];
  // Steps along the x axis
  steps: number;
  domain: ChartDomain;
  xTicks: ChartTick[];
  yTicks: ChartTick[];
  // The tick to draw a stronger line at: zero, for a gap
  baseline?: number;
  // The line brought forward, the others faded
  highlighted?: string | null;
  // What the labels at the lines' ends are, for the room to leave on the right
  endLabels?: keyof typeof PLOT_RIGHT;
  // The chart's height
  className: string;
  // Drawn over the plot, and placed in it by percentages
  children?: ReactNode;
}

/*
 * A line chart's plot: gridlines, axis labels and lines. The SVG stretches to the plot, so nothing
 * is measured and the server's HTML is already the finished chart; labels are HTML placed by
 * percentages, so they don't stretch with it. The lines wipe in once, left to right.
 */
export const ChartFrame = ({
  series,
  steps,
  domain,
  xTicks,
  yTicks,
  baseline,
  highlighted = null,
  endLabels = 'none',
  className,
  children
}: ChartFrameProps) => (
  <div className={cn('relative w-full', className)}>
    <div className={cn(PLOT, PLOT_RIGHT[endLabels])}>
      <div aria-hidden="true" className="num text-xs text-faint">
        {yTicks.map(tick => (
          <span
            key={tick.at}
            className={cn(
              'absolute inset-x-0 h-px',
              tick.at === baseline ? 'bg-line-strong' : 'bg-line'
            )}
            style={{ top: `${valueY(tick.at, domain)}%` }}>
            <span className="absolute right-full -translate-y-1/2 pr-2">{tick.label}</span>
          </span>
        ))}
        {xTicks.map(tick => (
          <span
            key={tick.at}
            className="absolute top-full -translate-x-1/2 pt-2 leading-none"
            style={{ left: `${stepX(tick.at, steps)}%` }}>
            {tick.label}
          </span>
        ))}
      </div>
      {/* 4px larger than the plot, so a line along its edge isn't cut in half */}
      <div aria-hidden="true" className="absolute -inset-1 wipe-in">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-1 h-[calc(100%-8px)] w-[calc(100%-8px)] overflow-visible">
          {series
            .toSorted((a, b) => Number(a.id === highlighted) - Number(b.id === highlighted))
            .map(line => (
              <path
                key={line.id}
                d={linePath(line.values, domain)}
                fill="none"
                stroke={line.colour}
                strokeWidth={line.id === highlighted ? 3 : 2}
                strokeDasharray={line.dashed ? DASH : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                className={cn(
                  'transition-opacity duration-150 ease-out motion-reduce:transition-none',
                  highlighted !== null && line.id !== highlighted && 'opacity-15'
                )}
              />
            ))}
        </svg>
      </div>
      {children}
    </div>
  </div>
);
