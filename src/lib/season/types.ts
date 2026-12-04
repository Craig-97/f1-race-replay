import { TyreCompound } from '~/lib/replay';

/* Only finished races are linked, replayable and can be the latest race */
export type RaceStatus = 'cancelled' | 'upcoming' | 'pending' | 'finished';

export interface Winner {
  code: string;
  name: string;
  teamColour: string;
}

export interface Race {
  year: number;
  /* Position among the year's races that weren't cancelled; null when cancelled */
  round: number | null;
  /* URL segment, e.g. "abu-dhabi"; null when cancelled */
  slug: string | null;
  sessionKey: number;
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
}

export type ResultStatus = 'finished' | 'dnf' | 'dns' | 'dsq';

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
  status: ResultStatus;
  /* Race time in seconds; the winner only */
  duration: number | null;
  /* Seconds behind the winner, whole laps behind, or null (winner, DNF, DNS, DSQ) */
  gapToLeader: number | { laps: number } | null;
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
