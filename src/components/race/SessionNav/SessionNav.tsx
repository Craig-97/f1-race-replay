'use client';

import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { m } from 'motion/react';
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
}

interface SessionNavProps {
  sessions: SessionLink[];
  // The session the race page itself shows: the race, or before it the last one run
  home: string;
  // Null when this race's pages were built ahead. Otherwise its links don't prefetch, and these
  // built pages of the same routes provide their skeletons (as in RaceTabNav)
  shellHrefs: string[] | null;
}

const NO_SHELLS: string[] = [];

/*
 * The weekend's sessions as links, in the order they're run, with a pill that slides to the one on
 * screen. One still to come is plain text with its start time.
 */
export const SessionNav = ({ sessions, home, shellHrefs }: SessionNavProps) => {
  const segment = useSelectedLayoutSegment();
  // The race's own tabs are segments too
  const active = segment !== null && SESSION_SEGMENTS.has(segment) ? segment : home;
  const keys = sessions.map(session => session.key);
  const { x, underlined, select } = useTabUnderline({ keys, active });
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
      <div className={SESSION_ROW}>
        <div aria-hidden="true" className="absolute inset-1">
          <m.span
            style={{ x, width: `${100 / sessions.length}%` }}
            className="block h-full rounded-md bg-text"
          />
        </div>
        <ul ref={list} className={cn(SESSION_LIST, 'relative')}>
          {sessions.map(({ key, label, href, startsAt }) => (
            <li key={key}>
              {href ? (
                <Link
                  href={href}
                  prefetch={shellHrefs === null ? undefined : false}
                  aria-current={key === active ? 'page' : undefined}
                  onClick={event => {
                    if (!opensElsewhere(event)) select(key);
                  }}
                  className={cn(
                    SESSION_CELL,
                    'transition-colors duration-150 ease-snap focus-visible:focus-ring-inset',
                    key === underlined ? 'text-bg' : 'text-muted hover:text-text'
                  )}>
                  {label}
                </Link>
              ) : (
                <span className={cn(SESSION_CELL, 'text-faint')}>
                  {label}
                  <span className="num text-xs tracking-normal normal-case">
                    {startsAt}
                    <span className="sr-only"> at the circuit</span>
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
};
