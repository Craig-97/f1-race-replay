import { CSSProperties } from 'react';
import { TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { ClassificationRow, resultTime } from '~/lib/season';
import { SECTION_HEADING } from '../constants';
import { PLACES, PODIUM_CARD, PODIUM_TEXT } from './constants';

/*
 * The top three: position, driver, team and race time or gap. The cards rise into place in
 * order P1, P2, P3 at first paint (CSS, no hydration wait); static with reduced motion.
 */
export const Podium = ({ classification }: { classification: ClassificationRow[] }) => {
  const podium = classification.filter(
    (row): row is ClassificationRow & { position: 1 | 2 | 3 } =>
      row.position !== null && row.position <= 3
  );

  return (
    <section aria-labelledby="podium" className="flex flex-col gap-5">
      <h2 id="podium" className={SECTION_HEADING}>
        Podium
      </h2>
      <ol className="grid gap-4 sm:grid-cols-3 sm:items-end">
        {podium.map(row => {
          const place = PLACES[row.position];
          return (
            <li
              key={row.driverNumber}
              className={cn(PODIUM_CARD, 'rise-in', place.order, place.step)}
              style={{ '--rise-delay': place.delay } as CSSProperties}>
              {/* The team colour along the top and glowing down into the card */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `linear-gradient(to bottom, color-mix(in srgb, ${row.teamColour} ${row.position === 1 ? 22 : 12}%, transparent), transparent 65%)`
                }}
              />
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1"
                style={{ backgroundColor: row.teamColour }}
              />
              <div className="relative flex items-start justify-between gap-3">
                <p className={PODIUM_TEXT.place}>
                  <span className="sr-only">Position </span>P{row.position}
                </p>
                <p className={cn('pt-1 text-right num text-muted', PODIUM_TEXT.time)}>
                  {resultTime(row)}
                </p>
              </div>
              <p className="relative mt-6 flex items-center gap-2.5">
                <TeamBar colour={row.teamColour} className="h-5" />
                <span className={PODIUM_TEXT.name}>{row.name}</span>
              </p>
              <p className={cn('relative text-muted', PODIUM_TEXT.team)}>{row.team}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
