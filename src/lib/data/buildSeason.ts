import { Driver, Meeting, Session, SessionResult } from '~/lib/openf1';
import {
  assignRounds,
  assignSlugs,
  driverName,
  FALLBACK_TEAM_COLOUR,
  localDate,
  Race,
  raceStatus,
  Sprint,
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
    ...outcome(session)
  }));
};
