import { FinishStatus, TyreCompound } from '~/lib/replay';

/* Only finished races are linked, replayable and can be the latest race */
export type RaceStatus = 'cancelled' | 'upcoming' | 'pending' | 'finished';

export interface Winner {
  code: string;
  name: string;
  teamColour: string;
}

/* A session of a race weekend. Also its page's route segment under the race (`race` has none) */
export type SessionKind =
  | 'practice-1'
  | 'practice-2'
  | 'practice-3'
  | 'sprint-qualifying'
  | 'sprint'
  | 'qualifying'
  | 'race';

export type PracticeKind = Extract<SessionKind, `practice-${number}`>;

export interface WeekendSession {
  kind: SessionKind;
  sessionKey: number;
  /* ISO times (UTC) */
  startsAt: string;
  endsAt: string;
  /*
   * As a race's, but a practice or qualifying session counts as finished by the clock alone: its
   * result may not be in yet
   */
  status: RaceStatus;
}

/* The Saturday sprint of a sprint weekend */
export interface Sprint {
  sessionKey: number;
  /* The session that set its grid; null when OpenF1 has none */
  qualifyingKey: number | null;
  startsAt: string;
  endsAt: string;
  localDate: string;
  status: RaceStatus;
  /* Finished sprints only */
  winner?: Winner;
}

export interface Race {
  year: number;
  /* Position among the year's races that weren't cancelled; null when cancelled */
  round: number | null;
  /* URL segment, e.g. "abu-dhabi"; null when cancelled */
  slug: string | null;
  sessionKey: number;
  /* The qualifying session, which set the grid; null when OpenF1 has none */
  qualifyingKey: number | null;
  meetingKey: number;
  circuitKey: number;
  /* "Abu Dhabi Grand Prix" */
  name: string;
  /* "Yas Marina Circuit" */
  circuit: string;
  country: string;
  countryCode: string;
  /* ISO times (UTC) */
  startsAt: string;
  endsAt: string;
  /* "04:00:00" or "-05:00:00" */
  gmtOffset: string;
  /* Calendar date at the circuit, "2025-12-07" */
  localDate: string;
  status: RaceStatus;
  /* Finished races only */
  winner?: Winner;
  /* Null on a weekend without one */
  sprint: Sprint | null;
  /* The weekend's sessions in the order they're run, without cancelled ones; [] when cancelled */
  sessions: WeekendSession[];
}

/* One row of a race's official classification */
export interface ClassificationRow {
  /* null for unclassified cars */
  position: number | null;
  driverNumber: number;
  code: string;
  /* "Max Verstappen" */
  name: string;
  /* "Verstappen": the name column at 375px */
  surname: string;
  team: string;
  teamColour: string;
  laps: number;
  points: number;
  status: FinishStatus;
  /* Race time in seconds; the winner only */
  duration: number | null;
  /* Seconds behind the winner, whole laps behind, or null (winner, DNF, DNS, DSQ) */
  gapToLeader: number | { laps: number } | null;
  /* Where the car started; null for a pit-lane start or when OpenF1 has no grid */
  grid: number | null;
  /* F1's headshot of the driver (`DriverPhoto`); null when OpenF1 has none */
  photo: string | null;
}

/* The part of qualifying a driver went out in; null for one who reached Q3 */
export type QualifyingExit = 'Q1' | 'Q2' | 'unplaced' | null;

/* One driver's qualifying */
export interface QualifyingRow {
  /* null for a driver OpenF1 gives no place (no time set, or disqualified) */
  position: number | null;
  driverNumber: number;
  code: string;
  name: string;
  surname: string;
  team: string;
  teamColour: string;
  /* Best time in Q1, Q2 and Q3 in seconds; null where none was set */
  times: [number | null, number | null, number | null];
  /* Whether each is the quickest of its session (purple) */
  fastest: [boolean, boolean, boolean];
  /* Their last session's time behind the pole time (ahead, when negative); null without, or for pole */
  gap: number | null;
  exit: QualifyingExit;
}

/* One driver's practice session */
export interface PracticeRow {
  /* null for a driver OpenF1 gives no place */
  position: number | null;
  driverNumber: number;
  code: string;
  name: string;
  surname: string;
  team: string;
  teamColour: string;
  /* Best lap in seconds; null when none was set */
  time: number | null;
  /* Seconds behind the quickest; null for the quickest, or without a time */
  gap: number | null;
  laps: number;
}

/* The results of a weekend's sessions that no race page of its own holds, for those with any */
export type WeekendResults = Partial<Record<PracticeKind, PracticeRow[]>> & {
  'sprint-qualifying'?: QualifyingRow[];
};

/* One driver's race lap by lap, for the lap chart, tyres and comparison */
export interface DriverLapHistory {
  driverNumber: number;
  /* When each lap ended, in ms from the race's start (`LapHistory.startedAt`), lap 1 first */
  ends: number[];
  /* Each lap's time in ms; null where OpenF1 has none */
  times: (number | null)[];
  stints: LapStint[];
}

export interface LapStint {
  firstLap: number;
  lastLap: number;
  compound: TyreCompound;
}

/* A race lap by lap: every driver who completed one, in finishing order */
export interface LapHistory {
  /* Epoch ms */
  startedAt: number;
  totalLaps: number;
  drivers: DriverLapHistory[];
}

/* Which side of a race the championship tables show: as they stood going in, or coming out */
export type StandingsView = 'before' | 'after';

/* A championship standing after a race, and before the weekend */
export interface StandingChange {
  /* After the race; null only if OpenF1 has none */
  position: number | null;
  /* Before the weekend; null when there's no earlier standing (new, or round 1) */
  previousPosition: number | null;
  points: number;
  previousPoints: number | null;
  /* Points scored this weekend (sprint included) */
  pointsGained: number;
}

export interface DriverStandingRow extends StandingChange {
  driverNumber: number;
  code: string;
  /* "Max Verstappen" */
  name: string;
  /* "Verstappen": the name at 375px */
  surname: string;
  team: string;
  teamColour: string;
}

export interface TeamStandingRow extends StandingChange {
  team: string;
  teamColour: string;
}

/* Both championships after a race, in order after it */
export interface RaceStandings {
  round: number;
  /* The round the changes compare with; null when there's nothing to compare (round 1) */
  previousRound: number | null;
  /* This weekend's changes include a sprint */
  includesSprint: boolean;
  /* null: OpenF1 has no rows for this race yet */
  drivers: DriverStandingRow[] | null;
  teams: TeamStandingRow[] | null;
}

/* One driver's quickest lap of a race; every figure is null for a driver with no timed lap */
export interface FastestLapRow {
  /* null for a driver with no timed lap */
  rank: number | null;
  driverNumber: number;
  code: string;
  /* "Max Verstappen" */
  name: string;
  /* "Verstappen": the name at 375px */
  surname: string;
  teamColour: string;
  lapNumber: number | null;
  /* Lap time in seconds */
  time: number | null;
  /* Seconds behind the fastest lap; null for the fastest */
  gap: number | null;
  /* Sector 1, 2 and 3 in seconds; null where OpenF1 has none */
  sectors: [number | null, number | null, number | null];
  /* The tyre on that lap; null when no stint covers it */
  compound: TyreCompound | null;
  /* Laps on the tyre before this one (0: new); null when OpenF1 has no age */
  tyreAge: number | null;
  /* The race's fastest lap (purple) */
  isFastestLap: boolean;
  /* The quickest value of each sector among these laps (purple) */
  fastestSectors: [boolean, boolean, boolean];
}

/* A Grand Prix that has been run, as a column of the season's charts and tables */
export interface SeasonRound {
  round: number;
  slug: string;
  name: string;
  countryCode: string;
  hasSprint: boolean;
}

/* One driver's Grand Prix, or sprint */
export interface SeasonResult {
  /* null when unclassified (DNF, DNS, DSQ) */
  position: number | null;
  status: FinishStatus;
  /* null for a pit-lane start or when OpenF1 has no grid */
  grid: number | null;
  points: number;
}

/* An entry in either championship: its place and points over the season */
interface SeasonEntry {
  /* null when OpenF1 gives none */
  position: number | null;
  points: number;
  /* The championship points after each round (`SeasonStats.rounds`); null where OpenF1 has none */
  pointsByRound: (number | null)[];
  wins: number;
}

export interface SeasonDriver extends SeasonEntry {
  /* The one id a driver keeps all season (a car number can change) */
  code: string;
  name: string;
  surname: string;
  /* Their latest team */
  team: string;
  teamColour: string;
  photo: string | null;
  podiums: number;
  /* By round; null for a round they didn't enter */
  results: (SeasonResult | null)[];
  sprints: (SeasonResult | null)[];
}

export interface SeasonTeam extends SeasonEntry {
  team: string;
  teamColour: string;
}

/* A season's championships round by round, each in championship order */
export interface SeasonStats {
  year: number;
  rounds: SeasonRound[];
  drivers: SeasonDriver[];
  teams: SeasonTeam[];
}

/* A driver's quickest race lap, sampled at `TELEMETRY_STEPS` even distances round the track */
export interface LapTelemetry {
  driverNumber: number;
  lapNumber: number;
  /* Seconds */
  time: number;
  /* Metres, from the car's speed */
  length: number;
  /* km/h */
  speed: number[];
  /* % */
  throttle: number[];
  brake: number[];
  /* 0 (neutral) to 8 */
  gear: number[];
}
