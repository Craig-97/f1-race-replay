'use client';

import { MouseEvent, ReactNode } from 'react';
import Link from 'next/link';
import { m } from 'motion/react';
import { useScrolledIntoRow, useTabUnderline } from '~/hooks';
import { cn } from '~/lib/cn';
import { TAB_ITEM, TAB_LABEL, TAB_LIST, TAB_ROW, TAB_SCROLLER } from './constants';

interface Tab {
  key: string;
  href: string;
  label: ReactNode;
  // False for a link that mustn't fetch anything until it's clicked
  prefetch?: false;
}

interface TabNavProps {
  'aria-label': string;
  tabs: Tab[];
  // The key of the tab on screen
  active: string;
  // The tabs' width, the same for each; the underline copies it
  tabClassName: string;
}

// A click that opens a new tab or window doesn't navigate this one
const opensElsewhere = (event: MouseEvent) =>
  event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

/*
 * Links styled as tabs, the one on screen marked as the current page, with an underline that
 * slides between them (see useTabUnderline). A row too wide for the page scrolls on its own, and
 * keeps the tab on screen in view.
 */
export const TabNav = ({ tabs, active, tabClassName, ...aria }: TabNavProps) => {
  const { x, underlined, select } = useTabUnderline({ keys: tabs.map(tab => tab.key), active });
  const { scroller, list } = useScrolledIntoRow<HTMLElement, HTMLUListElement>(
    tabs.findIndex(tab => tab.key === underlined)
  );
  const item = cn(TAB_ITEM, tabClassName);

  return (
    <nav {...aria} ref={scroller} className={TAB_SCROLLER}>
      <div className={TAB_ROW}>
        <ul ref={list} className={TAB_LIST}>
          {tabs.map(tab => (
            <li key={tab.key} className={item}>
              <Link
                href={tab.href}
                prefetch={tab.prefetch}
                aria-current={tab.key === active ? 'page' : undefined}
                onClick={event => {
                  if (!opensElsewhere(event)) select(tab.key);
                }}
                className={cn(
                  TAB_LABEL,
                  'transition-colors duration-150 ease-snap focus-visible:focus-ring-inset',
                  tab.key === underlined ? 'text-text' : 'text-muted hover:text-text'
                )}>
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
        {/* Laid out like the tabs, so the underline is exactly one tab wide */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-px flex">
          <m.span style={{ x }} className={cn('block', item)}>
            <span className="block px-2">
              <span className="block h-0.5 rounded-full bg-text" />
            </span>
          </m.span>
          {tabs.slice(1).map(tab => (
            <span key={tab.key} className={item} />
          ))}
        </div>
      </div>
    </nav>
  );
};
