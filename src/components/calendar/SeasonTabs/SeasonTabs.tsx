'use client';

import { MouseEvent, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { INDICATOR_SPRING, ROUTES } from '~/constants';
import { cn } from '~/lib/cn';

interface SeasonTabsProps {
  years: number[];
  // The season on screen
  active: number;
}

// A click that opens a new tab or window doesn't navigate this one
const opensElsewhere = (event: MouseEvent) =>
  event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

// Every tab is the same width, so the underline moves a whole tab per step
const offset = (years: number[], year: number) => `${Math.max(0, years.indexOf(year)) * 100}%`;

/*
 * The season switcher: links to each season, the one on screen marked as the current page. A
 * click slides the underline to that season straight away, before the page has changed. At
 * 375px the row scrolls sideways on its own.
 *
 * Next.js keeps visited pages alive but hidden (Activity), each with its own copy of these
 * tabs. So the underline only animates on a click in this copy: a copy that's shown again, or
 * a new page, puts it under its own season at once, and a hidden copy forgets its click.
 */
export const SeasonTabs = ({ years, active }: SeasonTabsProps) => {
  const [clicked, setClicked] = useState<number | null>(null);
  const x = useMotionValue(offset(years, active));
  const reduceMotion = useReducedMotion();
  const underlined = clicked ?? active;

  // Runs when this copy is shown (again) or its season changes; the cleanup runs when it hides
  useLayoutEffect(() => {
    x.jump(offset(years, active));
    return () => setClicked(null);
  }, [x, years, active]);

  const select = (year: number) => {
    setClicked(year);
    if (reduceMotion) x.jump(offset(years, year));
    else animate(x, offset(years, year), INDICATOR_SPRING);
  };

  return (
    <nav
      aria-label="Seasons"
      className="-mx-4 [scrollbar-width:none] overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="relative flex min-w-max border-b border-line">
        {years.map(year => (
          <li key={year} className="w-21">
            <Link
              href={ROUTES.season(year)}
              aria-current={year === active ? 'page' : undefined}
              onClick={event => {
                if (!opensElsewhere(event)) select(year);
              }}
              className={cn(
                'block rounded-t-md pt-2 pb-3 text-center font-display text-xl leading-none font-semibold tracking-[0.04em] transition-colors duration-150 ease-snap focus-visible:focus-ring-inset',
                year === underlined ? 'text-text' : 'text-muted hover:text-text'
              )}>
              {year}
            </Link>
          </li>
        ))}
        <motion.span
          aria-hidden="true"
          style={{ x }}
          className="pointer-events-none absolute -bottom-px left-0 w-21 px-2">
          <span className="block h-0.5 rounded-full bg-text" />
        </motion.span>
      </ul>
    </nav>
  );
};
