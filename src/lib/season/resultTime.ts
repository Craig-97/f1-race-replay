import { ClassificationRow, StandingChange } from './types';

const pad = (value: number, length: number) => String(value).padStart(length, '0');

/* 5167.469 s → "1:26:07.469"; a sprint's 2388.162 s → "39:48.162" */
export const formatRaceTime = (seconds: number) => {
  const millis = Math.round(seconds * 1000);
  const hours = Math.floor(millis / 3_600_000);
  const minutes = Math.floor(millis / 60_000) % 60;
  const secs = Math.floor(millis / 1000) % 60;
  const rest = `${pad(secs, 2)}.${pad(millis % 1000, 3)}`;
  return hours > 0 ? `${hours}:${pad(minutes, 2)}:${rest}` : `${minutes}:${rest}`;
};

/* 18.085 → "18.085" (seconds to the millisecond) */
export const formatSector = (seconds: number) => {
  const millis = Math.round(seconds * 1000);
  return `${Math.floor(millis / 1000)}.${pad(millis % 1000, 3)}`;
};

/* 86.725 → "1:26.725"; 58.1 → "58.100" (no minutes under a minute) */
export const formatLapTime = (seconds: number) => {
  const millis = Math.round(seconds * 1000);
  const minutes = Math.floor(millis / 60_000);
  const rest = formatSector((millis % 60_000) / 1000);
  return minutes > 0 ? `${minutes}:${rest.padStart(6, '0')}` : rest;
};

/* 0.412 → "+0.412"; -0.412 → "−0.412" */
export const formatLapGap = (seconds: number) =>
  `${seconds < 0 ? '−' : '+'}${formatSector(Math.abs(seconds))}`;

/* Laps a tyre had done before the lap: 0 → "New", 1 → "1 lap", 12 → "12 laps" */
export const formatTyreAge = (laps: number) => {
  if (laps === 0) return 'New';
  return `${laps} ${laps === 1 ? 'lap' : 'laps'}`;
};

/* 25 → "25"; 0.5 → "0.5" (one decimal only for a half point) */
export const formatPoints = (points: number) =>
  Number.isInteger(points) ? String(points) : points.toFixed(1);

/*
 * Places gained or lost over the weekend: up 2 from P5 to P3, "new" with no earlier standing,
 * "same" when unchanged (or OpenF1 has no position after)
 */
export const standingChange = ({
  position,
  previousPosition
}: Pick<StandingChange, 'position' | 'previousPosition'>): {
  kind: 'up' | 'down' | 'same' | 'new';
  places: number;
} => {
  if (previousPosition === null) return { kind: 'new', places: 0 };
  if (position === null || position === previousPosition) return { kind: 'same', places: 0 };
  if (position < previousPosition) return { kind: 'up', places: previousPosition - position };
  return { kind: 'down', places: position - previousPosition };
};

/*
 * Sorts championship rows into their order before the weekend. Those with no earlier standing go
 * last, keeping the order they came in.
 */
export const byPreviousPosition = (
  a: Pick<StandingChange, 'previousPosition'>,
  b: Pick<StandingChange, 'previousPosition'>
) =>
  (a.previousPosition ?? Number.MAX_SAFE_INTEGER) - (b.previousPosition ?? Number.MAX_SAFE_INTEGER);

/* 12.594 → "+12.594s"; { laps: 1 } → "+1 Lap" */
export const formatResultGap = (gap: number | { laps: number }) => {
  if (typeof gap === 'number') return `+${gap.toFixed(3)}s`;
  return `+${gap.laps} ${gap.laps === 1 ? 'Lap' : 'Laps'}`;
};

export const STATUS_LABELS = { dnf: 'DNF', dns: 'DNS', dsq: 'DSQ' } as const;

/*
 * A classification row's Time/Gap: the race time for the winner, the gap for the others,
 * DNF / DNS / DSQ for cars that didn't finish, "—" when OpenF1 has no figure
 */
export const resultTime = (row: ClassificationRow) => {
  if (row.status !== 'finished') return STATUS_LABELS[row.status];
  if (row.duration !== null) return formatRaceTime(row.duration);
  if (row.gapToLeader !== null) return formatResultGap(row.gapToLeader);
  return '—';
};

/*
 * Places a car made up from its grid slot (lost, when negative); null for one that didn't finish,
 * or started from no known slot
 */
export const placesGained = ({
  grid,
  position,
  status
}: Pick<ClassificationRow, 'grid' | 'position' | 'status'>): number | null =>
  // OpenF1 places many cars that retired
  status !== 'finished' || grid === null || position === null ? null : grid - position;
