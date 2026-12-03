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
