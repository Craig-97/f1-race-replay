'use client';

import { useId, useRef, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useInView } from 'motion/react';
import { CursorChart } from '~/components/charts';
import { Button, Skeleton } from '~/components/ui';
import { formatLapTime, LapTelemetry, TELEMETRY_STEPS } from '~/lib/season';
import { telemetryQuery } from '~/lib/season/telemetryQuery';
import { ChartPanel } from '../ChartPanel';
import { CompareDriver } from '../Compare/constants';
import { CompareReadout } from '../CompareReadout';
import { SECTION_HEADING } from '../constants';
import { TELEMETRY_CHARTS, TELEMETRY_MIN_HEIGHT } from './constants';

interface LapComparisonProps {
  sessionKey: number;
  drivers: [CompareDriver, CompareDriver];
}

/* Every kilometre round the lap */
const kilometres = (length: number) =>
  Array.from({ length: Math.floor(length / 1000) + 1 }, (_, km) => ({
    at: ((km * 1000) / length) * (TELEMETRY_STEPS - 1),
    label: String(km)
  }));

const lapLabel = (lap: LapTelemetry | null | undefined) =>
  lap ? `${formatLapTime(lap.time)} on lap ${lap.lapNumber}` : 'no timed lap';

/*
 * Two drivers' quickest laps: speed, throttle, brake and gear against the distance round the lap.
 * Loaded as it nears the screen: each is a request to OpenF1 the first time anyone asks for it.
 */
export const LapComparison = ({ sessionKey, drivers }: LapComparisonProps) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();
  const ref = useRef<HTMLElement>(null);
  const near = useInView(ref, { once: true, margin: '400px' });
  const [step, setStep] = useState<number | null>(null);
  const laps = useQueries({
    queries: drivers.map(({ driverNumber }) => ({
      ...telemetryQuery({ sessionKey, driverNumber }),
      enabled: near
    }))
  });
  const failed = laps.some(lap => lap.isError);
  const loaded = laps.flatMap(lap => lap.data ?? []);
  const lengths = loaded.map(lap => lap.length);

  const content = () => {
    if (failed) {
      return (
        <div role="alert" className="flex flex-col items-start gap-4">
          <p className="text-pretty text-muted">
            Couldn&rsquo;t load the telemetry. OpenF1 may be busy.
          </p>
          <Button onClick={() => laps.forEach(lap => lap.isError && void lap.refetch())}>
            Try again
          </Button>
        </div>
      );
    }
    if (laps.some(lap => lap.data === undefined)) {
      return (
        <div aria-busy="true" className="flex flex-1 flex-col gap-4">
          <p role="status" className="sr-only">
            Loading telemetry
          </p>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="w-full flex-1" />
        </div>
      );
    }
    if (loaded.length === 0) {
      return <p className="text-pretty text-muted">OpenF1 has no telemetry for these laps.</p>;
    }
    const distance = step === null ? null : (step / (TELEMETRY_STEPS - 1)) * lengths[0];
    const at = (side: number, key: (typeof TELEMETRY_CHARTS)[number]['key']) => {
      const lap = laps[side].data;
      return step === null || !lap ? '–' : String(lap[key][step]);
    };
    return (
      <>
        <CompareReadout
          caption={
            distance === null
              ? 'Point at or tap a chart to read a place on the lap.'
              : `${(distance / 1000).toFixed(2)} km round the lap`
          }
          columns={TELEMETRY_CHARTS.map(chart => chart.title)}
          rows={drivers.map((driver, side) => ({
            id: String(driver.driverNumber),
            code: driver.code,
            colour: driver.teamColour,
            dashed: side === 1,
            values: TELEMETRY_CHARTS.map(chart => at(side, chart.key))
          }))}
        />
        {TELEMETRY_CHARTS.map(chart => (
          <CursorChart
            key={chart.key}
            title={chart.title}
            note={chart.unit}
            series={drivers.flatMap((driver, side) => {
              const lap = laps[side].data;
              if (!lap) return [];
              return [
                {
                  id: String(driver.driverNumber),
                  label: driver.code,
                  name: driver.name,
                  colour: driver.teamColour,
                  dashed: side === 1,
                  values: lap[chart.key]
                }
              ];
            })}
            steps={TELEMETRY_STEPS}
            domain={chart.domain}
            xTicks={kilometres(lengths[0])}
            yTicks={chart.ticks}
            cursor={step}
            onCursorChange={setStep}
            valueText={at =>
              drivers
                .map(({ name }, side) => {
                  const lap = laps[side].data;
                  return `${name} ${lap ? `${lap[chart.key][at]} ${chart.unit}` : 'no lap'}`;
                })
                .join(', ')
            }
            bigStep={30}
            className={chart.className}
          />
        ))}
        <p className="text-xs text-faint">Distance round the lap, in kilometres</p>
      </>
    );
  };

  return (
    <section ref={ref} aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h3 id={id} className={SECTION_HEADING}>
          Fastest lap
        </h3>
        {/* A line each on phones, there from the start so nothing below moves */}
        <p className="flex min-h-10 flex-wrap gap-x-4 text-sm text-muted sm:min-h-5">
          {laps.every(lap => lap.data !== undefined)
            ? drivers.map(({ code, driverNumber }, side) => (
                <span key={driverNumber} className="flex gap-1.5">
                  {code}
                  <span className="num">{lapLabel(laps[side].data)}</span>
                </span>
              ))
            : null}
        </p>
      </div>
      <ChartPanel>
        <div className={`flex flex-col gap-4 ${failed ? '' : TELEMETRY_MIN_HEIGHT}`}>
          {content()}
        </div>
      </ChartPanel>
    </section>
  );
};
