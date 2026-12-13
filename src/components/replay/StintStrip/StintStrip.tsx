'use client';

import { AnimatePresence, motion } from 'motion/react';
import { INSTANT, STINT_GROW_SPRING } from '~/constants';
import { DriverStint } from '~/lib/replay';
import { COMPOUND_FILL, COMPOUND_LETTER } from './constants';

interface StintStripProps {
  stints: DriverStint[];
  /* The lap the driver is on (or their last; 0 on the grid), where the stint in use ends for now */
  lapNow: number;
  totalLaps: number;
  /* False for a long seek: segments jump to their length */
  animate: boolean;
}

/* A number of laps as a share of the race, for CSS */
const percent = (laps: number, { of }: { of: number }) => `${(laps / of) * 100}%`;

/*
 * The race as a bar from lap 1 to the flag, each stint so far a segment in its compound's colour
 * (with its letter when there's room), the laps still to come left empty. A segment grows by
 * `scaleX` from its left edge as laps go by: the fill is the strip's full width, scaled down to
 * its share. Decorative: the stint list says the same in words.
 */
export const StintStrip = ({ stints, lapNow, totalLaps, animate }: StintStripProps) => (
  <div aria-hidden="true" className="relative h-4 overflow-hidden rounded-sm bg-line">
    {/* Stints already there when the panel opens are drawn at once; new ones grow from nothing */}
    <AnimatePresence initial={false}>
      {stints.map(stint => {
        const laps = (stint.lastLap ?? lapNow) - stint.firstLap + 1;
        const left = percent(stint.firstLap - 1, { of: totalLaps });
        return (
          <motion.span
            key={stint.firstLap}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: laps / totalLaps }}
            transition={animate ? STINT_GROW_SPRING : INSTANT}
            className={`absolute inset-y-0 w-full origin-left ${COMPOUND_FILL[stint.compound]}`}
            style={{ left }}
          />
        );
      })}
    </AnimatePresence>
    {/* Letters and the dividers between stints sit over the fills, unscaled */}
    {stints.map((stint, index) => {
      const laps = (stint.lastLap ?? lapNow) - stint.firstLap + 1;
      return (
        <span
          key={stint.firstLap}
          className="@container absolute inset-y-0 flex items-center justify-center"
          style={{
            left: percent(stint.firstLap - 1, { of: totalLaps }),
            width: percent(laps, { of: totalLaps })
          }}>
          {index > 0 ? <span className="absolute inset-y-0 left-0 w-0.5 bg-bg" /> : null}
          <span className="hidden font-display text-[10px] leading-none font-bold text-bg @min-[20px]:inline">
            {COMPOUND_LETTER[stint.compound]}
          </span>
        </span>
      );
    })}
  </div>
);
