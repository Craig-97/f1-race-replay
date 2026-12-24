import { CSSProperties } from 'react';
import { DriverPhoto, PlacesChange, TeamBar } from '~/components/ui';
import { cn } from '~/lib/cn';
import { ClassificationRow, placesGained, resultTime } from '~/lib/season';
import { SECTION_HEADING } from '../constants';
import {
  PLACES,
  PODIUM_CARD,
  PODIUM_LIST,
  PODIUM_PHOTO,
  PODIUM_TEXT,
  PODIUM_TEXT_COLUMN
} from './constants';

/*
 * The top three: photo, position, driver, team, race time or gap, and where they started. The
 * cards rise into place in order P1, P2, P3 at first paint (CSS, no hydration wait); static with
 * reduced motion.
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
      <ol className={PODIUM_LIST}>
        {podium.map(row => {
          const place = PLACES[row.position];
          const places = placesGained(row);
          return (
            <li
              key={row.driverNumber}
              className={cn(PODIUM_CARD, 'rise-in', place.order)}
              style={{ '--rise-delay': place.delay } as CSSProperties}>
              {/* The team colour along the top and glowing down into the card */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `linear-gradient(to bottom, color-mix(in srgb, ${row.teamColour} ${row.position === 1 ? 30 : 18}%, transparent), transparent 75%)`
                }}
              />
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1"
                style={{ backgroundColor: row.teamColour }}
              />
              <div className={PODIUM_TEXT_COLUMN}>
                <p className={PODIUM_TEXT.place}>
                  <span className="sr-only">Position </span>P{row.position}
                </p>
                <p className="flex items-center gap-2.5">
                  <TeamBar colour={row.teamColour} className="h-5" />
                  <span className={PODIUM_TEXT.name}>{row.name}</span>
                </p>
                <p className={cn('text-muted', PODIUM_TEXT.line)}>{row.team}</p>
                <p className={cn('num text-muted', PODIUM_TEXT.line)}>{resultTime(row)}</p>
                <p className={cn('flex items-center gap-2 text-muted', PODIUM_TEXT.line)}>
                  {row.grid === null ? 'Start place unknown' : `Started P${row.grid}`}
                  {places === null ? null : <PlacesChange places={places} />}
                </p>
              </div>
              <div className={PODIUM_PHOTO}>
                <DriverPhoto
                  driver={row}
                  sizes={place.sizes}
                  className={cn('aspect-square sm:aspect-auto', place.photo)}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
