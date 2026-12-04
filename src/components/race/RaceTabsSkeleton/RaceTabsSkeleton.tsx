import { TAB_ITEM, TAB_LABEL, TAB_LIST, TAB_ROW, TAB_SCROLLER } from '~/components/ui';
import { cn } from '~/lib/cn';
import { RACE_TAB_BAR, RACE_TAB_WIDTH, RACE_TABS } from '../constants';

/*
 * The tab bar's layout while the race streams in: the same bar with its labels as plain text and
 * no underline, so nothing moves when the links arrive.
 */
export const RaceTabsSkeleton = () => (
  <div aria-busy="true" className={RACE_TAB_BAR}>
    <div className={TAB_SCROLLER}>
      <div className={TAB_ROW}>
        <ul className={TAB_LIST}>
          {RACE_TABS.map(tab => (
            <li key={tab.key} className={cn(TAB_ITEM, RACE_TAB_WIDTH)}>
              <span className={cn(TAB_LABEL, 'text-muted')}>{tab.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  </div>
);
