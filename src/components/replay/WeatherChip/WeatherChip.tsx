'use client';

import { AnimatePresence, motion } from 'motion/react';
import { DropletIcon } from '~/components/ui';
import { cn } from '~/lib/cn';
import {
  formatTemperature,
  formatWind,
  weatherSentence,
  WeatherReading,
  windArrowAngle
} from '~/lib/replay';
import { useReplayStore } from '~/state/replay';
import { WindArrow } from '../WindArrow';

const LABEL = 'text-[10px] text-faint uppercase';
// Fixed widths in tabular figures, so 9° → 10° or 99% → 100% moves nothing beside them
const FIGURE = 'inline-block text-right num text-text';
const GROUP = 'inline-flex items-baseline gap-1';

const Rain = () => (
  <motion.span
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.2, ease: 'easeOut' }}
    className="inline-flex items-center gap-1 self-center font-display font-semibold tracking-[0.06em] text-tyre-wet uppercase">
    <DropletIcon className="size-3" />
    Rain
  </motion.span>
);

const Readings = ({ reading, north }: { reading: WeatherReading; north: number }) => (
  <>
    <span className={GROUP}>
      <span className={LABEL}>Air</span>
      <span className={`${FIGURE} min-w-[3ch]`}>{formatTemperature(reading.air)}</span>
    </span>
    <span className={GROUP}>
      <span className={LABEL}>Trk</span>
      <span className={`${FIGURE} min-w-[3ch]`}>{formatTemperature(reading.track)}</span>
    </span>
    <span className={GROUP}>
      <span className={LABEL}>Hum</span>
      <span className={`${FIGURE} min-w-[4ch]`}>{Math.round(reading.humidity)}%</span>
    </span>
    <span className={GROUP}>
      <span className={LABEL}>Wind</span>
      <WindArrow angle={windArrowAngle({ north, windDirection: reading.windDirection })} />
      <span className={`${FIGURE} min-w-[4ch]`}>{formatWind(reading.windSpeed)}</span>
      <span className={LABEL}>m/s</span>
    </span>
  </>
);

/*
 * The weather at the replay's moment: Rain while it rains, air and track temperature, humidity
 * and wind with an arrow pointing downwind on the drawn map. Not a live region (it changes every
 * replay minute); screen readers get one sentence. Nothing without a reading yet.
 */
export const WeatherChip = ({ className }: { className?: string }) => {
  // The same object until the reading changes, so it re-renders only then
  const reading = useReplayStore(s => s.timeline.weather[s.tower.weather] ?? null);
  const north = useReplayStore(s => s.timeline.track.north);

  if (!reading) return null;

  return (
    <p
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full border border-line-strong px-2.5 text-xs whitespace-nowrap',
        className
      )}>
      <span className="sr-only">{weatherSentence(reading)}</span>
      <span aria-hidden="true" className="inline-flex items-baseline gap-1.5">
        <AnimatePresence initial={false}>
          {reading.raining ? <Rain key="rain" /> : null}
        </AnimatePresence>
        <Readings reading={reading} north={north} />
      </span>
    </p>
  );
};
