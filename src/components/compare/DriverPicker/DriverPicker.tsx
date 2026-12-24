'use client';

import { useId } from 'react';
import { SeriesKey } from '~/components/charts';
import { DriverPhoto } from '~/components/ui';
import { CompareDriver } from '../Compare/constants';

interface DriverPickerProps {
  // "First driver"
  label: string;
  drivers: CompareDriver[];
  selected: CompareDriver;
  // The other side's driver, who can't be picked twice
  taken: number;
  // How their lines are drawn
  dashed: boolean;
  onSelect: (driverNumber: number) => void;
}

/* One side of a comparison: the driver's photo, how their line looks, and a list to change them */
export const DriverPicker = ({
  label,
  drivers,
  selected,
  taken,
  dashed,
  onSelect
}: DriverPickerProps) => {
  const id = useId();

  return (
    <div className="relative flex items-end gap-3 overflow-hidden rounded-xl border border-line bg-panel max-sm:flex-col-reverse max-sm:items-stretch">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `linear-gradient(to bottom, color-mix(in srgb, ${selected.teamColour} 20%, transparent), transparent 80%)`
        }}
      />
      <div className="relative flex min-w-0 flex-1 flex-col gap-2 p-3 sm:p-4">
        <span className="flex items-center gap-2 text-xs text-muted">
          <SeriesKey colour={selected.teamColour} dashed={dashed} />
          <label htmlFor={id}>{label}</label>
        </span>
        <select
          id={id}
          value={selected.driverNumber}
          onChange={event => onSelect(Number(event.target.value))}
          className="h-11 w-full min-w-0 cursor-pointer rounded-md border border-line-strong bg-row px-2 font-display text-base font-semibold">
          {drivers.map(driver => (
            <option
              key={driver.driverNumber}
              value={driver.driverNumber}
              disabled={driver.driverNumber === taken}>
              {driver.name}
            </option>
          ))}
        </select>
        <span className="text-sm text-muted">{selected.team}</span>
      </div>
      <DriverPhoto
        driver={selected}
        sizes="(width >= 40rem) 128px, 160px"
        className="mx-auto size-28 shrink-0 max-sm:mt-3 sm:mt-3 sm:size-32"
      />
    </div>
  );
};
