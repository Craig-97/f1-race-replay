import { TabNav } from '~/components/ui';
import { ROUTES } from '~/constants';

interface SeasonTabsProps {
  years: number[];
  // The season on screen
  active: number;
}

/* The season switcher: links to each season, the one on screen marked as the current page */
export const SeasonTabs = ({ years, active }: SeasonTabsProps) => (
  <TabNav
    aria-label="Seasons"
    tabs={years.map(year => ({ key: String(year), href: ROUTES.season(year), label: year }))}
    active={String(active)}
    tabClassName="w-21"
  />
);
