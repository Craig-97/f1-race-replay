import { TabNav } from '~/components/ui';
import { ROUTES } from '~/constants';

interface SeasonTabsProps {
  years: number[];
  // The season on screen
  active: number;
  // The page the tabs switch the season of: the calendar unless told
  page?: 'season' | 'standings';
}

/* The season switcher: links to each season, the one on screen marked as the current page */
export const SeasonTabs = ({ years, active, page = 'season' }: SeasonTabsProps) => (
  <TabNav
    aria-label="Seasons"
    tabs={years.map(year => ({ key: String(year), href: ROUTES[page](year), label: year }))}
    active={String(active)}
    tabClassName="w-21"
  />
);
