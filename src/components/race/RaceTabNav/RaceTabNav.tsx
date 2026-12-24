'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import { TabNav } from '~/components/ui';
import { useAppShellPrefetch } from '~/hooks';
import { RACE_TAB_BAR, RACE_TAB_WIDTH, RACE_TABS, RaceTabKey } from '../constants';

interface RaceTabNavProps {
  hrefs: Record<RaceTabKey, string>;
  // Null when this race's tabs were built ahead. Otherwise the tabs that load data of their own
  // don't prefetch their page (nor does the tab on screen), and these built pages of the same
  // routes provide their skeletons
  shellHrefs: string[] | null;
}

const NO_SHELLS: string[] = [];

/* The tab that may prefetch on any race: the classification is already loaded, for the podium */
const LOADED_TAB: RaceTabKey = 'classification';

/* The race's tab bar, in its layout: the tab on screen is the layout's child segment */
export const RaceTabNav = ({ hrefs, shellHrefs }: RaceTabNavProps) => {
  const segment = useSelectedLayoutSegment();
  // The Classification tab is the race page itself, with no segment
  const active = segment ?? 'classification';
  const refreshShells = useAppShellPrefetch({ hrefs: shellHrefs ?? NO_SHELLS, after: active });

  // Like a `<Link>`, the bar asks again when a pointer or focus arrives
  return (
    <div className={RACE_TAB_BAR} onPointerEnter={refreshShells} onFocus={refreshShells}>
      <TabNav
        aria-label="Race results"
        tabs={RACE_TABS.map(tab => {
          // None while on screen: a page not built yet answers a prefetch of itself with a 404
          const waits = shellHrefs !== null && (tab.key !== LOADED_TAB || tab.key === active);
          return { ...tab, href: hrefs[tab.key], prefetch: waits ? false : undefined };
        })}
        active={active}
        tabClassName={RACE_TAB_WIDTH}
      />
    </div>
  );
};
