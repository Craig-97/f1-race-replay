import { Driver, Meeting, Session, SessionResult } from '~/lib/openf1';
import {
  assignRounds,
  assignSlugs,
  driverName,
  FALLBACK_TEAM_COLOUR,
  localDate,
  Race,
  raceStatus,
  SessionKind,
  Sprint,
  WeekendSession,
  Winner
} from '~/lib/season';

interface SeasonInputs {
  year: number;
  /* The year's sessions, of every kind */
  sessions: Session[];
  meetings: Meeting[];
  /* P1 rows of the races and sprints that have ended */
  results: SessionResult[];
  /* Drivers of the races and sprints that have ended */
  drivers: Driver[];
  /* Epoch ms the statuses are worked out at */
  now: number;
}

// By OpenF1's session names; anything else (testing days) isn't part of a race weekend
const SESSION_KINDS: Partial<Record<string, SessionKind>> = {
  'Practice 1': 'practice-1',
  'Practice 2': 'practice-2',
  'Practice 3': 'practice-3',
  'Sprint Qualifying': 'sprint-qualifying',
  Sprint: 'sprint',
  Qualifying: 'qualifying',
  Race: 'race'
};

const toWinner = (driverNumber: number, driver: Driver | undefined): Winner => ({
  code: driver?.code ?? String(driverNumber),
  name: driver ? driverName(driver.fullName) : `Car ${driverNumber}`,
  teamColour: driver?.teamColour ?? FALLBACK_TEAM_COLOUR
});

/* A season's races in calendar order, with rounds, slugs, statuses and winners */
export const buildSeason = ({
  year,
  sessions,
  meetings,
  results,
  drivers,
  now
}: SeasonInputs): Race[] => {
  const sorted = sessions
    .filter(session => session.sessionName === 'Race')
    .toSorted((a, b) => a.startTime - b.startTime);
  const sessionOf = (meetingKey: number, name: string) =>
    sessions.find(s => s.meetingKey === meetingKey && s.sessionName === name);
  const meetingNames = new Map(meetings.map(meeting => [meeting.meetingKey, meeting.meetingName]));
  const names = sorted.map(
    session => meetingNames.get(session.meetingKey) ?? `${session.countryName} Grand Prix`
  );
  const slugs = assignSlugs(
    sorted.map((session, index) => ({
      name: names[index],
      location: session.location,
      isCancelled: session.isCancelled
    }))
  );
  const rounds = assignRounds(sorted);
  const winners = new Map(
    results.filter(result => result.position === 1).map(r => [r.sessionKey, r.driverNumber])
  );
  const driversByEntry = new Map(drivers.map(d => [`${d.sessionKey}:${d.driverNumber}`, d]));

  /* What a Grand Prix and a sprint are each worked out from their own session */
  const outcome = (session: Session) => {
    const winnerNumber = winners.get(session.sessionKey);
    const status = raceStatus({ ...session, hasWinner: winnerNumber !== undefined }, now);
    const times = {
      sessionKey: session.sessionKey,
      startsAt: new Date(session.startTime).toISOString(),
      endsAt: new Date(session.endTime).toISOString(),
      localDate: localDate(session.startTime, session.gmtOffset),
      status
    };
    if (status !== 'finished' || winnerNumber === undefined) return times;
    const driver = driversByEntry.get(`${session.sessionKey}:${winnerNumber}`);
    return { ...times, winner: toWinner(winnerNumber, driver) };
  };
  // Practice and qualifying have no winner to wait for, so the clock alone finishes them
  const sessionsOf = (meetingKey: number) =>
    sessions
      .filter(own => own.meetingKey === meetingKey && !own.isCancelled)
      .toSorted((a, b) => a.startTime - b.startTime)
      .flatMap((own): WeekendSession[] => {
        const kind = SESSION_KINDS[own.sessionName];
        if (!kind) return [];
        const isRace = kind === 'race' || kind === 'sprint';
        const hasWinner = !isRace || winners.has(own.sessionKey);
        return [
          {
            kind,
            sessionKey: own.sessionKey,
            startsAt: new Date(own.startTime).toISOString(),
            endsAt: new Date(own.endTime).toISOString(),
            status: raceStatus({ ...own, hasWinner }, now)
          }
        ];
      });
  const sprintOf = (meetingKey: number): Sprint | null => {
    const session = sessionOf(meetingKey, 'Sprint');
    if (!session || session.isCancelled) return null;
    const qualifyingKey = sessionOf(meetingKey, 'Sprint Qualifying')?.sessionKey ?? null;
    return { ...outcome(session), qualifyingKey };
  };

  return sorted.map((session, index) => ({
    year,
    round: rounds[index],
    slug: slugs[index],
    qualifyingKey: sessionOf(session.meetingKey, 'Qualifying')?.sessionKey ?? null,
    meetingKey: session.meetingKey,
    circuitKey: session.circuitKey,
    name: names[index],
    circuit: session.circuitShortName,
    country: session.countryName,
    countryCode: session.countryCode,
    gmtOffset: session.gmtOffset,
    sprint: session.isCancelled ? null : sprintOf(session.meetingKey),
    sessions: session.isCancelled ? [] : sessionsOf(session.meetingKey),
    ...outcome(session)
  }));
};
