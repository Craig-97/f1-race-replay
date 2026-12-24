'use client';

import { useId, useState } from 'react';
import { CursorChart } from '~/components/charts';
import { ChartPanel } from '~/components/ui';
import { SECTION_HEADING } from '~/constants';
import { countTicks, niceTicks } from '~/lib/charts';
import {
  DriverLapHistory,
  formatLapTime,
  gapByLap,
  gapDomain,
  lapTimes,
  paceDomain
} from '~/lib/season';
import { CompareDriver } from '../Compare/constants';
import { CompareReadout } from '../CompareReadout';
import { GAP_HEIGHT, PACE_HEIGHT } from './constants';

interface PaceComparisonProps {
  drivers: [CompareDriver, CompareDriver];
  histories: [DriverLapHistory, DriverLapHistory];
  totalLaps: number;
}

const seconds = (value: number) => `${Math.abs(value).toFixed(1)}s`;

/* "1:30", or "1:30.5" between whole seconds */
const axisTime = (time: number) => formatLapTime(time).slice(0, Number.isInteger(time) ? -4 : -2);

/* Two drivers' races against each other: the gap at the end of each lap, and their lap times */
export const PaceComparison = ({ drivers, histories, totalLaps }: PaceComparisonProps) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();
  const [lap, setLap] = useState<number | null>(null);
  const [first, second] = drivers;
  const gaps = gapByLap(histories, totalLaps);
  const times = histories.map(history => lapTimes(history, totalLaps));
  const gapRange = gapDomain(gaps);
  const paceRange = paceDomain(times.flat());
  const xTicks = countTicks(totalLaps);

  /* "3.2s ahead" for one driver, the other's the opposite */
  const gapText = (step: number, side: number) => {
    const gap = gaps[step];
    if (gap === null || gap === undefined) return '–';
    const ahead = side === 0 ? gap >= 0 : gap < 0;
    return `${seconds(gap)} ${ahead ? 'ahead' : 'behind'}`;
  };
  const timeText = (step: number, side: number) => {
    const time = times[side][step];
    return time === null ? '–' : formatLapTime(time);
  };

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h3 id={id} className={SECTION_HEADING}>
        Race pace
      </h3>
      <ChartPanel>
        <CompareReadout
          caption={lap === null ? 'Point at or tap a chart to read a lap.' : `Lap ${lap + 1}`}
          columns={['Lap time', 'Gap']}
          rows={drivers.map((driver, side) => ({
            id: String(driver.driverNumber),
            code: driver.code,
            colour: driver.teamColour,
            dashed: side === 1,
            values: lap === null ? ['–', '–'] : [timeText(lap, side), gapText(lap, side)]
          }))}
        />
        <CursorChart
          title="Gap"
          note={`Seconds. Above the line, ${first.code} is ahead of ${second.code}`}
          series={[
            {
              id: 'gap',
              label: 'Gap',
              name: 'Gap',
              colour: 'var(--color-text)',
              dashed: false,
              values: gaps
            }
          ]}
          steps={totalLaps}
          domain={gapRange}
          xTicks={xTicks}
          yTicks={niceTicks(gapRange, { format: at => String(Math.abs(at)) })}
          baseline={0}
          cursor={lap}
          onCursorChange={setLap}
          valueText={step => `Lap ${step + 1}, ${first.name} ${gapText(step, 0)}`}
          bigStep={10}
          className={GAP_HEIGHT}
        />
        <CursorChart
          title="Lap times"
          note="Slow laps (pit stops, Safety Car) run off the top"
          series={drivers.map((driver, side) => ({
            id: String(driver.driverNumber),
            label: driver.code,
            name: driver.name,
            colour: driver.teamColour,
            dashed: side === 1,
            values: times[side]
          }))}
          steps={totalLaps}
          domain={paceRange}
          xTicks={xTicks}
          yTicks={niceTicks(paceRange, { format: axisTime })}
          cursor={lap}
          onCursorChange={setLap}
          valueText={step =>
            `Lap ${step + 1}, ${first.name} ${timeText(step, 0)}, ${second.name} ${timeText(step, 1)}`
          }
          bigStep={10}
          className={PACE_HEIGHT}
        />
      </ChartPanel>
    </section>
  );
};
