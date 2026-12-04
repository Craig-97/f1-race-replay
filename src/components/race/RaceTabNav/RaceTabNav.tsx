'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import { TabNav } from '~/components/ui';
import { RACE_TAB_BAR, RACE_TAB_WIDTH, RACE_TABS, RaceTabKey } from '../constants';

/* The race page's tab bar, in its layout: the tab on screen is the layout's child segment */
export const RaceTabNav = ({ hrefs }: { hrefs: Record<RaceTabKey, string> }) => {
  const segment = useSelectedLayoutSegment();

  return (
    <div className={RACE_TAB_BAR}>
      <TabNav
        aria-label="Race results"
        tabs={RACE_TABS.map(tab => ({ ...tab, href: hrefs[tab.key] }))}
        // The Classification tab is the race page itself, with no segment
        active={segment ?? 'classification'}
        tabClassName={RACE_TAB_WIDTH}
      />
    </div>
  );
};
