'use client';

import { KeyboardEvent, PointerEvent } from 'react';
import { ChartDomain, ChartSeries, ChartTick, stepAt, stepX, valueY } from '~/lib/charts';
import { ChartFrame } from '../ChartFrame';
import { STEP_KEYS } from './constants';

interface CursorChartProps {
  // What it shows: "Gap", "Speed"
  title: string;
  // Beside the title: the unit, or how to read it
  note?: string;
  series: ChartSeries[];
  steps: number;
  domain: ChartDomain;
  xTicks: ChartTick[];
  yTicks: ChartTick[];
  baseline?: number;
  // The step read out, shared by the charts of one x axis; null for none
  cursor: number | null;
  onCursorChange: (step: number | null) => void;
  // The values at a step in words, for screen readers: "Lap 12, Verstappen 1:27.301"
  valueText: (step: number) => string;
  // How far Page Up and Page Down go
  bigStep: number;
  // The chart's height
  className: string;
}

/*
 * A chart of one or two lines read with a cursor: it follows the pointer or a finger, or the arrow
 * keys (Home, End, Page Up and Page Down too). The page writes out the values under it.
 */
export const CursorChart = ({
  title,
  note,
  series,
  steps,
  domain,
  xTicks,
  yTicks,
  baseline,
  cursor,
  onCursorChange,
  valueText,
  bigStep,
  className
}: CursorChartProps) => {
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onCursorChange(stepAt((event.clientX - box.left) / box.width, steps));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && cursor !== null) return onCursorChange(null);
    const next = STEP_KEYS[event.key]?.({ at: cursor ?? 0, last: steps - 1, bigStep });
    if (next === undefined) return;
    event.preventDefault();
    onCursorChange(Math.min(steps - 1, Math.max(0, next)));
  };

  return (
    <div className="flex flex-col gap-1">
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="font-display text-base font-semibold">{title}</span>
        {note ? <span className="text-faint">{note}</span> : null}
      </p>
      <ChartFrame
        series={series}
        steps={steps}
        domain={domain}
        xTicks={xTicks}
        yTicks={yTicks}
        baseline={baseline}
        className={className}>
        {cursor === null ? null : (
          <div aria-hidden="true">
            <span
              className="absolute inset-y-0 w-px bg-line-strong"
              style={{ left: `${stepX(cursor, steps)}%` }}
            />
            {series.map(({ id, colour, values }) => {
              const value = values[cursor] ?? null;
              if (value === null || value < domain.min || value > domain.max) return null;
              return (
                <span
                  key={id}
                  className="absolute size-2.5 -translate-1/2 rounded-full ring-2 ring-bg"
                  style={{
                    left: `${stepX(cursor, steps)}%`,
                    top: `${valueY(value, domain)}%`,
                    backgroundColor: colour
                  }}
                />
              );
            })}
          </div>
        )}
        <div
          role="slider"
          tabIndex={0}
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={steps - 1}
          aria-valuenow={cursor ?? 0}
          aria-valuetext={valueText(cursor ?? 0)}
          className="absolute inset-x-0 -top-2 bottom-0 cursor-crosshair touch-pan-y rounded-sm"
          onPointerMove={follow}
          onPointerDown={follow}
          onPointerLeave={event => {
            if (event.pointerType === 'mouse') onCursorChange(null);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => onCursorChange(null)}
        />
      </ChartFrame>
    </div>
  );
};
