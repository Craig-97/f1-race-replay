import { useId } from 'react';
import { FastestLapRow } from '~/lib/season';
import { TABLE } from '../Classification/constants';
import { FastestLapsHead } from '../FastestLapsHead';
import { FastestLapsRow } from '../FastestLapsRow';

/*
 * Every driver's quickest lap, ranked, with the fastest lap and the quickest sectors in purple.
 * Rows fade in quickly in order; static with reduced motion. The tab above is its visible title,
 * so the heading is for screen readers.
 */
export const FastestLaps = ({ laps }: { laps: FastestLapRow[] }) => {
  // Next.js keeps visited races alive but hidden, so ids can't be fixed
  const id = useId();

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="sr-only">
        Fastest laps
      </h2>
      {laps.some(row => row.time !== null) ? (
        <div className="overflow-hidden rounded-xl border border-line bg-panel">
          <table className={TABLE}>
            <FastestLapsHead />
            <tbody>
              {laps.map((row, index) => (
                <FastestLapsRow key={row.driverNumber} row={row} index={index} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-xl panel p-5 text-pretty text-muted sm:p-6">
          Lap times for this race aren&rsquo;t available yet.
        </p>
      )}
    </section>
  );
};
