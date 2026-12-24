'use client';

import { useId, useState } from 'react';
import { ResultsNote } from '~/components/ui';
import { LapHistory } from '~/lib/season';
import { DriverPicker } from '../DriverPicker';
import { LapComparison } from '../LapComparison';
import { PaceComparison } from '../PaceComparison';
import { COMPARE_PICKERS, CompareDriver } from './constants';

interface CompareProps {
  sessionKey: number;
  laps: LapHistory;
  // Those who completed a lap, in finishing order
  drivers: CompareDriver[];
}

/*
 * Any two drivers' races side by side, the top two to start with: the gap between them, their lap
 * times and their quickest laps. The tab above is its visible title.
 */
export const Compare = ({ sessionKey, laps, drivers }: CompareProps) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();
  const [picked, setPicked] = useState([drivers[0]?.driverNumber, drivers[1]?.driverNumber]);
  const [first, second] = picked.map(number =>
    drivers.find(driver => driver.driverNumber === number)
  );
  const historyOf = (driver: CompareDriver) =>
    laps.drivers.find(own => own.driverNumber === driver.driverNumber)!;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-10">
      <h2 id={id} className="sr-only">
        Compare
      </h2>
      {first && second ? (
        <>
          <div className={COMPARE_PICKERS}>
            <DriverPicker
              label="First driver"
              drivers={drivers}
              selected={first}
              taken={second.driverNumber}
              dashed={false}
              onSelect={number => setPicked([number, second.driverNumber])}
            />
            <DriverPicker
              label="Second driver"
              drivers={drivers}
              selected={second}
              taken={first.driverNumber}
              dashed
              onSelect={number => setPicked([first.driverNumber, number])}
            />
          </div>
          <PaceComparison
            drivers={[first, second]}
            histories={[historyOf(first), historyOf(second)]}
            totalLaps={laps.totalLaps}
          />
          <LapComparison sessionKey={sessionKey} drivers={[first, second]} />
        </>
      ) : (
        <ResultsNote>Lap times for this race aren&rsquo;t available yet.</ResultsNote>
      )}
    </section>
  );
};
