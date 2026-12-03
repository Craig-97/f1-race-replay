import { Driver, Meeting, Session, SessionResult } from '~/lib/openf1';
import {
  assignRounds,
  assignSlugs,
  driverName,
  FALLBACK_TEAM_COLOUR,
  localDate,
  Race,
  raceStatus,
  Winner
} from '~/lib/season';

interface SeasonInputs {
  year: number;
  /* The year's race sessions */
  sessions: Session[];
  meetings: Meeting[];
  /* P1 rows of the races that have ended */
  results: SessionResult[];
  /* Drivers of the races that have ended */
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
  const sorted = sessions.toSorted((a, b) => a.startTime - b.startTime);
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

  return sorted.map((session, index) => {
    const winnerNumber = winners.get(session.sessionKey);
    const status = raceStatus({ ...session, hasWinner: winnerNumber !== undefined }, now);
    const race: Race = {
      year,
      round: rounds[index],
      slug: slugs[index],
      sessionKey: session.sessionKey,
      meetingKey: session.meetingKey,
      circuitKey: session.circuitKey,
      name: names[index],
      circuit: session.circuitShortName,
      country: session.countryName,
      countryCode: session.countryCode,
      startsAt: new Date(session.startTime).toISOString(),
      endsAt: new Date(session.endTime).toISOString(),
      gmtOffset: session.gmtOffset,
      localDate: localDate(session.startTime, session.gmtOffset),
      status
    };
    if (status !== 'finished' || winnerNumber === undefined) return race;
    const driver = driversByEntry.get(`${session.sessionKey}:${winnerNumber}`);
    return { ...race, winner: toWinner(winnerNumber, driver) };
  });
};
