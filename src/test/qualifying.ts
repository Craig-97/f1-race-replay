import { Driver, Lap, RaceControlMessage } from '~/lib/openf1/schemas';
import {
  buildQualifyingTimeline,
  QualifyingInputs,
  qualifyingParts,
  qualifyingWindow
} from '~/lib/qualifying/build';
import { QualifyingRow } from '~/lib/season';
import recorded from './fixtures/qualifyingSessions.json';
import { sampleTimeline } from './fixtures/replayTimeline';

/*
 * Recorded qualifying sessions, cut down to what decides the tower: race control, lap times and
 * the official result. The cars' positions aren't recorded, so every car sits in its garage unless
 * a test says otherwise.
 * - São Paulo 2024: four red flags in the rain, and a Q2 that was never resumed.
 * - Monaco 2024: many deleted laps, two disqualified cars and extra chequered flags after Q3.
 * - Britain 2026: 22 cars, a 13-minute Q3 and a deleted lap given back later.
 */
export type RecordedSession = keyof typeof recorded;

type Session = (typeof recorded)[RecordedSession];

export const recordedInputs = (name: RecordedSession) => {
  const session: Session = recorded[name];
  const raceControl = session.raceControl.map(row => {
    const [time, category, flag, scope, message] = row as [
      number,
      string,
      string | null,
      string | null,
      string
    ];
    return { time, category, flag, scope, message } as RaceControlMessage;
  });
  const laps = session.laps.map(row => {
    const [driverNumber, lapNumber, startTime, duration, pitOut] = row as [
      number,
      number,
      number | null,
      number | null,
      0 | 1
    ];
    const sectors = [null, null, null] as const;
    return {
      driverNumber,
      lapNumber,
      startTime,
      duration,
      isPitOutLap: pitOut === 1,
      sectors
    } as Lap;
  });
  const results = session.results.map(row => {
    const [driverNumber, position, times] = row as [number, number | null, QualifyingRow['times']];
    return { driverNumber, position, times };
  });
  return { year: session.year, raceControl, laps, results };
};

const exitOf = ({ position, times }: Pick<QualifyingRow, 'position' | 'times'>) => {
  if (position === null) return 'unplaced' as const;
  if (position <= 10) return null;
  return times[1] === null ? ('Q1' as const) : ('Q2' as const);
};

/* The official result as `buildQualifying` ranks it */
export const recordedRows = (name: RecordedSession) =>
  recordedInputs(name).results.map(row => ({ ...row, exit: exitOf(row) }) as QualifyingRow);

/* A recorded session as the server builds it, ready to decode; override any of the inputs */
export const recordedQualifying = (
  name: RecordedSession,
  overrides: Partial<QualifyingInputs> = {}
) => {
  const { year, raceControl, laps, results } = recordedInputs(name);
  const parts = qualifyingParts(raceControl, { sprint: false, year });
  const window = qualifyingWindow(parts, laps);
  const seconds = (window.end - window.t0) / 1000 + 1;
  const parked = Array.from({ length: seconds }, () => 0);
  return buildQualifyingTimeline({
    sessionKey: 1,
    sprint: false,
    parts,
    window,
    track: sampleTimeline.track,
    drivers: results.map(
      ({ driverNumber }) =>
        ({
          driverNumber,
          code: `D${driverNumber}`,
          fullName: `Driver ${driverNumber}`,
          lastName: `Surname ${driverNumber}`,
          teamName: `Team ${driverNumber}`,
          teamColour: '#FF0000',
          photo: null
        }) as Driver
    ),
    laps,
    stints: [],
    raceControl,
    weather: [],
    radio: [],
    gmtOffset: '00:00:00',
    results: recordedRows(name),
    progress: Object.fromEntries(results.map(({ driverNumber }) => [driverNumber, parked])),
    positionQuality: 'good',
    ...overrides
  });
};
