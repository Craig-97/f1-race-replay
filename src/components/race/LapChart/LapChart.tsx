'use client';

import { useId } from 'react';
import { HighlightChart } from '~/components/charts';
import { countTicks } from '~/lib/charts';
import { LapChartDriver } from '~/lib/season';
import { ChartPanel } from '../ChartPanel';
import { ResultsNote } from '../ResultsNote';
import { LAP_CHART_HEIGHT, PLACE_TICKS } from './constants';

const ending = ({ status, finish, places }: LapChartDriver) => {
  if (status === 'dsq') return 'Disqualified';
  if (status === 'finished' && finish !== null) return `Finished P${finish}`;
  const last = places.findLastIndex(place => place !== null);
  return last > 0 ? `Out after lap ${last}` : 'Out on lap 1';
};

/* "Started P3 · Finished P1" */
const summary = (driver: LapChartDriver) => {
  const start = driver.grid === null ? 'Start place unknown' : `Started P${driver.grid}`;
  return `${start} · ${ending(driver)}`;
};

/*
 * Every driver's place at the end of every lap, from the grid to the flag. The tab above is its
 * visible title, so the heading is for screen readers.
 */
export const LapChart = ({ drivers }: { drivers: LapChartDriver[] }) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();
  const steps = drivers[0]?.places.length ?? 0;
  // A car that never completed a lap still held a place on the grid
  const lastPlace = Math.max(0, ...drivers.map(driver => driver.places[0] ?? 0), drivers.length);
  const byId = new Map(drivers.map(driver => [String(driver.driverNumber), driver]));

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="sr-only">
        Lap chart
      </h2>
      {drivers.length === 0 ? (
        <ResultsNote>Lap times for this race aren&rsquo;t available yet.</ResultsNote>
      ) : (
        <ChartPanel>
          <HighlightChart
            legendLabel="Drivers"
            hint="Position at the end of each lap. Pick a driver to follow their race."
            series={drivers.map(driver => ({
              id: String(driver.driverNumber),
              label: driver.code,
              name: driver.name,
              colour: driver.teamColour,
              dashed: driver.dashed,
              values: driver.places
            }))}
            steps={steps}
            domain={{ min: 1, max: lastPlace, inverted: true }}
            xTicks={countTicks(steps, { first: 0 }).map((tick, index) =>
              index === 0 ? { ...tick, label: 'Grid' } : tick
            )}
            yTicks={PLACE_TICKS.filter(place => place <= lastPlace).map(place => ({
              at: place,
              label: String(place)
            }))}
            // Those who retired have no end at the flag: their buttons name them
            endLabels={drivers.flatMap(driver => {
              const at = driver.places.at(-1) ?? null;
              return at === null ? [] : [{ id: String(driver.driverNumber), at }];
            })}
            describe={(line, step) => {
              const driver = byId.get(line.id)!;
              const lap = step === 0 ? 'on the grid' : `at the end of lap ${step}`;
              return (
                <>
                  <span className="font-semibold text-text">{driver.name}</span>
                  {step === null ? null : ` · P${line.values[step]} ${lap}`} · {summary(driver)}
                </>
              );
            }}
            className={LAP_CHART_HEIGHT}
          />
        </ChartPanel>
      )}
    </section>
  );
};
