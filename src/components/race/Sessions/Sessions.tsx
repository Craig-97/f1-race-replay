import { ROUTES } from '~/constants';
import { cn } from '~/lib/cn';
import { formatLocalTime, newestSession, Race, SESSION_LABELS, SessionKind } from '~/lib/season';
import { SESSION_CELL } from '../constants';
import { SessionNav } from '../SessionNav';

interface SessionsProps {
  race: Race;
  slug: string;
  // The race whose pages the build rendered ahead (the latest), if there is one
  builtRace: Race | null;
}

const HREFS: Record<SessionKind, (year: number, slug: string) => string> = {
  'practice-1': ROUTES.racePractice1,
  'practice-2': ROUTES.racePractice2,
  'practice-3': ROUTES.racePractice3,
  'sprint-qualifying': ROUTES.raceSprintQualifying,
  sprint: ROUTES.raceSprint,
  qualifying: ROUTES.raceQualifying,
  race: ROUTES.race
};

/*
 * The built race's pages for the sessions this race has too: their routes' skeletons cost nothing
 * there
 */
const shellsFrom = (builtRace: Race | null, race: Race) => {
  if (!builtRace?.slug) return [];
  const { year, slug, sessions } = builtRace;
  const own = new Set(race.sessions.map(({ kind }) => kind));
  return sessions
    .filter(({ kind }) => kind !== 'race' && own.has(kind))
    .map(({ kind }) => HREFS[kind](year, slug));
};

/*
 * The weekend's session switcher; nothing before its first session has been run. The built race's
 * links prefetch their page (see RaceTabs). On another race so does a session the built race has no
 * page for, and so no skeleton to lend, like a sprint: its result is a request or two.
 */
export const Sessions = ({ race, slug, builtRace }: SessionsProps) => {
  const newest = newestSession(race);
  if (!newest) return null;
  const isBuilt = builtRace?.sessionKey === race.sessionKey;
  const lent = new Set(builtRace?.sessions.map(({ kind }) => kind));

  return (
    <SessionNav
      sessions={race.sessions.map(({ kind, status, startsAt }) => ({
        key: kind,
        label: SESSION_LABELS[kind],
        href: status === 'finished' ? HREFS[kind](race.year, slug) : null,
        // The race is over, so its sprint isn't still to come: OpenF1 has no winner for it
        note:
          race.status === 'finished'
            ? 'No result'
            : `${formatLocalTime(startsAt, race.gmtOffset)} track time`,
        prefetches: isBuilt || (builtRace !== null && !lent.has(kind))
      }))}
      home={race.status === 'finished' ? 'race' : newest.kind}
      pillLabels={race.sessions.map(({ kind }) => (
        <span key={kind} className={cn(SESSION_CELL, 'text-bg forced-colors:text-[HighlightText]')}>
          {SESSION_LABELS[kind]}
        </span>
      ))}
      shellHrefs={isBuilt ? null : shellsFrom(builtRace, race)}
    />
  );
};
