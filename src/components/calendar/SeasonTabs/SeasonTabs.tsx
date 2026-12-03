'use client';

import { MouseEvent, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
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

/*
 * The season switcher: links to each season, the one on screen marked as the current page. The
 * underline slides to a clicked season straight away, before the page has changed. At 375px
 * the row scrolls sideways on its own.
 */
export const SeasonTabs = ({ years, active }: SeasonTabsProps) => {
  const [clicked, setClicked] = useState<number | null>(null);
  const [shownFor, setShownFor] = useState(active);
  // A new page (or browser back) resets the optimistic choice
  if (shownFor !== active) {
    setShownFor(active);
    setClicked(null);
  }
  const underlined = clicked ?? active;

  return (
    <nav
      aria-label="Seasons"
      className="-mx-4 [scrollbar-width:none] overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max border-b border-line">
        {years.map(year => (
          <li key={year} className="relative">
            <Link
              href={ROUTES.season(year)}
              aria-current={year === active ? 'page' : undefined}
              onClick={event => {
                if (!opensElsewhere(event)) setClicked(year);
              }}
              className={cn(
                'block rounded-t-md px-4 pt-2 pb-3 font-display text-xl leading-none font-semibold tracking-[0.04em] transition-colors duration-150 ease-snap focus-visible:focus-ring-inset',
                year === underlined ? 'text-text' : 'text-muted hover:text-text'
              )}>
              {year}
            </Link>
            {year === underlined ? (
              <motion.span
                layoutId="season-tabs-underline"
                transition={INDICATOR_SPRING}
                aria-hidden="true"
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-text"
              />
            ) : null}
          </li>
        ))}
      </ul>
    </nav>
  );
};
