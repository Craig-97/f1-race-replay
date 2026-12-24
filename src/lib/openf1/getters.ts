import 'server-only';
import { openf1Fetch } from './client';
import { Comparison } from './query';

/*
 * One getter per OpenF1 endpoint. Filters are named after our fields; a list of session keys
 * asks for all of them in one request (OpenF1 ORs repeated keys).
 */

type Keys = number | number[];

/* A season's sessions: all of them, or only those of one name ("Race") */
export const getSessions = ({ year, sessionName }: { year: number; sessionName?: string }) =>
  openf1Fetch('sessions', { year, session_name: sessionName });

/* Meetings (Grand Prix weekends, plus testing) of a season */
export const getMeetings = ({ year }: { year: number }) => openf1Fetch('meetings', { year });

/* Classified results; `position: { lte: 3 }` limits it to the podium */
export const getSessionResults = ({
  sessionKey,
  position
}: {
  sessionKey: Keys;
  position?: number | Comparison;
}) => openf1Fetch('session_result', { session_key: sessionKey, position });

/*
 * Drivers entered in each session, with that session's team and colour: by session, or by driver
 * across a range of meetings (`meetingKey: { gte: first, lt: this }`). One is required, so it
 * can't ask for every driver OpenF1 has.
 */
type DriverFilter =
  | { sessionKey: Keys; driverNumber?: never; meetingKey?: never }
  | { sessionKey?: never; driverNumber: Keys; meetingKey: Comparison };

export const getDrivers = (filter: DriverFilter) =>
  filter.sessionKey === undefined
    ? openf1Fetch('drivers', { driver_number: filter.driverNumber, meeting_key: filter.meetingKey })
    : openf1Fetch('drivers', { session_key: filter.sessionKey });

export const getLaps = ({
  sessionKey,
  driverNumber
}: {
  sessionKey: number;
  driverNumber?: number;
}) => openf1Fetch('laps', { session_key: sessionKey, driver_number: driverNumber });

/*
 * Car positions (~2.5 MB per driver for a race), optionally limited to a time window. Several
 * drivers in one request save requests against OpenF1's per-minute limit.
 */
export const getLocation = ({
  sessionKey,
  driverNumber,
  time
}: {
  sessionKey: number;
  driverNumber: Keys;
  time?: Comparison;
}) => openf1Fetch('location', { session_key: sessionKey, driver_number: driverNumber, date: time });

/* Position changes; the rows before the start give the grid order */
export const getPositions = ({ sessionKey }: { sessionKey: number }) =>
  openf1Fetch('position', { session_key: sessionKey });

export const getIntervals = ({
  sessionKey,
  driverNumber
}: {
  sessionKey: number;
  driverNumber?: number;
}) => openf1Fetch('intervals', { session_key: sessionKey, driver_number: driverNumber });

export const getStints = ({ sessionKey }: { sessionKey: number }) =>
  openf1Fetch('stints', { session_key: sessionKey });

export const getPitStops = ({ sessionKey }: { sessionKey: number }) =>
  openf1Fetch('pit', { session_key: sessionKey });

export const getRaceControl = ({ sessionKey }: { sessionKey: number }) =>
  openf1Fetch('race_control', { session_key: sessionKey });

/* Weather readings, one a minute (about 200 for a race, ~35 KB) */
export const getWeather = ({ sessionKey }: { sessionKey: number }) =>
  openf1Fetch('weather', { session_key: sessionKey });

/* The grid set by each qualifying (or sprint qualifying) session */
export const getStartingGrid = ({ sessionKey }: { sessionKey: Keys }) =>
  openf1Fetch('starting_grid', { session_key: sessionKey });

export const getTeamRadio = ({ sessionKey }: { sessionKey: number }) =>
  openf1Fetch('team_radio', { session_key: sessionKey });

export const getOvertakes = ({ sessionKey }: { sessionKey: number }) =>
  openf1Fetch('overtakes', { session_key: sessionKey });

/* One car's telemetry in a time window (a lap is ~350 rows); never a whole session's */
export const getCarData = ({
  sessionKey,
  driverNumber,
  time
}: {
  sessionKey: number;
  driverNumber: number;
  time: Comparison;
}) => openf1Fetch('car_data', { session_key: sessionKey, driver_number: driverNumber, date: time });

/* Drivers' championship (beta) after each points session of the meetings */
export const getDriverStandings = ({ meetingKey }: { meetingKey: Keys }) =>
  openf1Fetch('championship_drivers', { meeting_key: meetingKey });

/* Constructors' championship (beta) after each points session of the meetings */
export const getTeamStandings = ({ meetingKey }: { meetingKey: Keys }) =>
  openf1Fetch('championship_teams', { meeting_key: meetingKey });
