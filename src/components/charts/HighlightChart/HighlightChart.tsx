'use client';

import { MouseEvent, ReactNode, useState } from 'react';
import {
  ChartDomain,
  ChartSeries,
  ChartTick,
  nearestSeries,
  stepAt,
  stepX,
  valueY
} from '~/lib/charts';
import { cn } from '~/lib/cn';
import { ChartFrame } from '../ChartFrame';
import { SeriesLegend } from '../SeriesLegend';

interface HighlightChartProps {
  // Names the lines' buttons: "Drivers"
  legendLabel: string;
  series: ChartSeries[];
  steps: number;
  domain: ChartDomain;
  xTicks: ChartTick[];
  yTicks: ChartTick[];
  // The labels at the lines' ends: a value each, for its height
  endLabels: { id: string; at: number }[];
  // Three-letter codes, or longer names, which take more room
  labels?: 'codes' | 'names';
  // The chart's height
  className: string;
  // With no line picked out
  hint: string;
  // What the line picked out shows: at the step under the pointer, or overall (null)
  describe: (line: ChartSeries, step: number | null) => ReactNode;
}

interface Pointed {
  id: string | null;
  step: number | null;
}

const NOTHING: Pointed = { id: null, step: null };

/*
 * A chart of many lines, told apart by picking one out: point at it, tap it, or use its button
 * below, which also works from the keyboard. A click or tap keeps it until the next.
 */
export const HighlightChart = ({
  legendLabel,
  series,
  steps,
  domain,
  xTicks,
  yTicks,
  endLabels,
  labels = 'codes',
  className,
  hint,
  describe
}: HighlightChartProps) => {
  const [pinned, setPinned] = useState<string | null>(null);
  const [pointed, setPointed] = useState(NOTHING);
  const highlighted = pointed.id ?? pinned;
  const line = series.find(({ id }) => id === highlighted);
  const value = line && pointed.step !== null ? (line.values[pointed.step] ?? null) : null;

  const under = (event: MouseEvent<HTMLDivElement>): Pointed => {
    const box = event.currentTarget.getBoundingClientRect();
    const step = stepAt((event.clientX - box.left) / box.width, steps);
    const share = (event.clientY - box.top) / box.height;
    return { id: nearestSeries(series, { step, share, domain }), step };
  };

  return (
    <div className="flex flex-col gap-4">
      {/* As tall as its longest text wraps to on a phone, so the chart doesn't move */}
      <p aria-live="polite" className="flex min-h-10 items-center text-sm text-pretty text-muted">
        {line ? <span>{describe(line, value === null ? null : pointed.step)}</span> : hint}
      </p>
      <ChartFrame
        series={series}
        steps={steps}
        domain={domain}
        xTicks={xTicks}
        yTicks={yTicks}
        highlighted={highlighted}
        endLabels={labels}
        className={className}>
        <div aria-hidden="true">
          {endLabels.map(({ id, at }) => (
            <span
              key={id}
              className={cn(
                'absolute left-full -translate-y-1/2 pl-2 font-display text-xs leading-none font-semibold whitespace-nowrap transition-colors duration-150',
                highlighted === null || id === highlighted ? 'text-text' : 'text-faint'
              )}
              style={{ top: `${valueY(at, domain)}%` }}>
              {series.find(own => own.id === id)?.label}
            </span>
          ))}
          {line && value !== null && pointed.step !== null ? (
            <span
              className="absolute size-2.5 -translate-1/2 rounded-full ring-2 ring-bg"
              style={{
                left: `${stepX(pointed.step, steps)}%`,
                top: `${valueY(value, domain)}%`,
                backgroundColor: line.colour
              }}
            />
          ) : null}
        </div>
        {/* A pointer's way in; the buttons below do the same from the keyboard */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -inset-y-2 cursor-pointer touch-pan-y"
          onPointerMove={event => {
            if (event.pointerType === 'mouse') setPointed(under(event));
          }}
          onPointerLeave={event => {
            if (event.pointerType === 'mouse') setPointed(NOTHING);
          }}
          onClick={event => {
            const { id } = under(event);
            setPinned(id === pinned ? null : id);
          }}
        />
      </ChartFrame>
      <SeriesLegend
        aria-label={legendLabel}
        series={series}
        pinned={pinned}
        onPin={setPinned}
        onPoint={id => setPointed({ id, step: null })}
      />
    </div>
  );
};
