import 'server-only';
import { openf1Fetch } from './client';
import { Comparison } from './query';
import { Session } from './schemas';

/*
 * One getter per OpenF1 endpoint. Filters are named after our fields; a list of session keys
 * asks for all of them in one request (OpenF1 ORs repeated keys).
 */

type Keys = number | number[];

/* Race (or other) sessions of a season */
export const getSessions = ({ year, sessionName }: { year: number; sessionName?: string }) =>
  openf1Fetch('sessions', { year, session_name: sessionName });

/* One session by key, or undefined when OpenF1 has none */
export const getSession = async ({
  sessionKey
}: {
  sessionKey: number;
}): Promise<Session | undefined> => (await openf1Fetch('sessions', { session_key: sessionKey }))[0];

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

/* Drivers entered in each session, with that session's team and colour */
export const getDrivers = ({ sessionKey }: { sessionKey: Keys }) =>
  openf1Fetch('drivers', { session_key: sessionKey });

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
