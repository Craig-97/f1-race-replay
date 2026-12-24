'use client';

import { FocusEvent, ReactNode } from 'react';
import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { m, MotionStyle } from 'motion/react';
import { PILL_SPRING } from '~/constants';
import { useAppShellPrefetch, useScrolledIntoRow, useTabUnderline } from '~/hooks';
import { cn } from '~/lib/cn';
import { opensElsewhere } from '~/lib/opensElsewhere';
import {
  SESSION_BAR,
  SESSION_CELL,
  SESSION_LIST,
  SESSION_ROW,
  SESSION_SEGMENTS
} from '../constants';

export interface SessionLink {
  key: string;
  label: string;
  // Null for a session that hasn't been run
  href: string | null;
  // When it's run, at the circuit, for one that hasn't been: "Sat 14:00"
  startsAt: string;
  // Whether its link may prefetch its own page
  prefetches: boolean;
}

interface SessionNavProps {
  sessions: SessionLink[];
  // The session the race page itself shows: the race, or before it the last one run
  home: string;
  // Null when this race's pages were built ahead. Otherwise these built pages of the same routes
  // provide the skeletons of links that don't prefetch (as in RaceTabNav)
  shellHrefs: string[] | null;
  // The labels once more, for the pill: rendered on the server, to keep them out of its code
  pillLabels: ReactNode;
}

const NO_SHELLS: string[] = [];

/*
 * Scrolls the row to a link focused by keyboard: a browser leaves one that's partly in view where
 * it is. Not on a press, which would move the link from under the pointer.
 */
const showWhole = ({ currentTarget }: FocusEvent<HTMLElement>) => {
  if (currentTarget.matches(':focus-visible')) {
    currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
};

/*
 * The weekend's sessions as links, in the order they're run, with a pill that slides to the one on
 * screen. One still to come is plain text with its start time.
 */
export const SessionNav = ({ sessions, home, shellHrefs, pillLabels }: SessionNavProps) => {
  // It renders again only when the page changes, so the compiler's caching would just be weight on
  // every race page
  'use no memo';
  const segment = useSelectedLayoutSegment();
  // The race's own tabs are segments too
  const active = segment !== null && SESSION_SEGMENTS.has(segment) ? segment : home;
  // On a race tab like Tyres, the race's link leads to another page of the session on screen
  const current = segment === null || segment === active ? 'page' : 'true';
  const keys = sessions.map(session => session.key);
  const { x, underlined, select } = useTabUnderline({ keys, active, spring: PILL_SPRING });
  const { scroller, list } = useScrolledIntoRow<HTMLElement, HTMLUListElement>(
    keys.indexOf(underlined)
  );
  const refreshShells = useAppShellPrefetch({ hrefs: shellHrefs ?? NO_SHELLS, after: active });

  return (
    <nav
      ref={scroller}
      aria-label="Weekend sessions"
      className={SESSION_BAR}
      onPointerEnter={refreshShells}
      onFocus={refreshShells}>
      <div className={cn(SESSION_ROW, 'group')}>
        <ul ref={list} className={SESSION_LIST}>
          {sessions.map(({ key, label, href, startsAt, prefetches }) => (
            <li key={key}>
              {href ? (
                <Link
                  href={href}
                  // Not the page on screen: one not built yet answers a prefetch of itself with a 404
                  prefetch={
                    prefetches && (shellHrefs === null || key !== active) ? undefined : false
                  }
                  aria-current={key === active ? current : undefined}
                  data-selected={key === underlined || undefined}
                  onClick={event => {
                    if (!opensElsewhere(event)) select(key);
                  }}
                  onFocus={showWhole}
                  className={cn(
                    SESSION_CELL,
                    'text-muted transition-colors duration-150 ease-snap hover:text-text focus-visible:focus-ring-inset'
                  )}>
                  {label}
                </Link>
              ) : (
                <span className={cn(SESSION_CELL, 'text-faint')}>
                  {label}
                  <span className="num text-xs tracking-normal normal-case">
                    {startsAt} track time
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>
        {/*
          Over the links, with the labels again in dark, so each one changes colour just where the
          pill covers it. It hides the selected link's focus ring too, and draws it instead
        */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-1">
          <m.div
            style={{ '--x': x, width: `${100 / sessions.length}%` } as MotionStyle}
            className="h-full translate-x-(--x) overflow-hidden rounded-md bg-text outline-offset-[-5px] outline-bg forced-color-adjust-none group-has-[[data-selected]:focus-visible]:outline-2 forced-colors:bg-[Highlight] forced-colors:outline-[HighlightText]">
            {/* As wide as every pill together, so this share of its own width keeps it still */}
            <div
              style={{
                width: `${sessions.length * 100}%`,
                transform: `translateX(calc(var(--x) / -${sessions.length}))`
              }}
              className={SESSION_LIST}>
              {pillLabels}
            </div>
          </m.div>
        </div>
      </div>
    </nav>
  );
};
