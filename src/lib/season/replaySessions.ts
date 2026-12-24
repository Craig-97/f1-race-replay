import { localDate } from './localDate';
import { sprintRace } from './sprint';
import { Race, SessionKind } from './types';

export type QualifyingKind = Extract<SessionKind, 'qualifying' | 'sprint-qualifying'>;

export type ReplayKind = QualifyingKind | 'sprint' | 'race';

export const isQualifying = (kind: SessionKind): kind is QualifyingKind =>
  kind === 'qualifying' || kind === 'sprint-qualifying';

const NAMES: Record<QualifyingKind, string> = {
  qualifying: 'Qualifying',
  'sprint-qualifying': 'Sprint Qualifying'
};

/*
 * A weekend's qualifying as a race of its own, as `sprintRace` does for the sprint; null without
 * one
 */
export const qualifyingRace = (race: Race, kind: QualifyingKind): Race | null => {
  const session = race.sessions.find(own => own.kind === kind);
  if (!session) return null;
  const { sessionKey, startsAt, endsAt, status } = session;
  return {
    ...race,
    sessionKey,
    startsAt,
    endsAt,
    status,
    name: `${race.name} ${NAMES[kind]}`,
    localDate: localDate(startsAt, race.gmtOffset),
    winner: undefined,
    sprint: null
  };
};

/* A session with a replay, as a race of its own */
export interface ReplaySession {
  kind: ReplayKind;
  race: Race;
}

/* The sessions of a weekend that can have a replay, the last one run first */
export const replaySessions = (race: Race): ReplaySession[] =>
  [
    { kind: 'race' as const, race },
    { kind: 'qualifying' as const, race: qualifyingRace(race, 'qualifying') },
    { kind: 'sprint' as const, race: sprintRace(race) },
    { kind: 'sprint-qualifying' as const, race: qualifyingRace(race, 'sprint-qualifying') }
  ].filter((session): session is ReplaySession => session.race !== null);
