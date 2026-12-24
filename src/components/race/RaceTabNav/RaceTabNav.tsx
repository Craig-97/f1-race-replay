'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import { TabNav } from '~/components/ui';
import { useAppShellPrefetch } from '~/hooks';
import { RACE_TAB_BAR, RACE_TAB_WIDTH, RACE_TABS, RaceTabKey, SPRINT_TAB } from '../constants';

interface RaceTabNavProps {
  hrefs: Record<RaceTabKey, string>;
  hasSprint: boolean;
  // Null when this race's tabs were built ahead. Otherwise the tabs that load data of their own
  // don't prefetch their page (nor does the tab on screen), and these built pages of the same
  // routes provide their skeletons
  shellHrefs: string[] | null;
}

const NO_SHELLS: string[] = [];

/*
 * Tabs that may prefetch on any race: the classification is already loaded, for the podium. The
 * built race may have no sprint to lend a skeleton, and a sprint's result is a few requests
 */
const CHEAP_TABS: RaceTabKey[] = ['classification', 'sprint'];

/* The race page's tab bar, in its layout: the tab on screen is the layout's child segment */
export const RaceTabNav = ({ hrefs, hasSprint, shellHrefs }: RaceTabNavProps) => {
  const segment = useSelectedLayoutSegment();
  // The Classification tab is the race page itself, with no segment
  const active = segment ?? 'classification';
  const refreshShells = useAppShellPrefetch({ hrefs: shellHrefs ?? NO_SHELLS, after: active });

  // Like a `<Link>`, the bar asks again when a pointer or focus arrives
  return (
    <div className={RACE_TAB_BAR} onPointerEnter={refreshShells} onFocus={refreshShells}>
      <TabNav
        aria-label="Race results"
        tabs={(hasSprint ? [...RACE_TABS, SPRINT_TAB] : RACE_TABS).map(tab => {
          // None while on screen: a page not built yet answers a prefetch of itself with a 404
          const waits =
            shellHrefs !== null && (!CHEAP_TABS.includes(tab.key) || tab.key === active);
          return { ...tab, href: hrefs[tab.key], prefetch: waits ? false : undefined };
        })}
        active={active}
        tabClassName={RACE_TAB_WIDTH}
      />
    </div>
  );
};
