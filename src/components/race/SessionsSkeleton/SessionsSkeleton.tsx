import { Skeleton } from '~/components/ui';
import { SESSION_BAR, SESSION_CELL, SESSION_LIST, SESSION_ROW } from '../constants';

// Every weekend has five. The bars make the row as wide as a normal weekend's
const SESSIONS = 5;

/* The session switcher's layout while the race streams in: which sessions it has isn't known yet */
export const SessionsSkeleton = () => (
  <div aria-busy="true" className={SESSION_BAR}>
    <div className={SESSION_ROW}>
      <div className={SESSION_LIST}>
        {Array.from({ length: SESSIONS }, (_, index) => (
          <span key={index} className={SESSION_CELL}>
            <Skeleton className="h-3.5 w-18.75" />
          </span>
        ))}
      </div>
    </div>
  </div>
);
