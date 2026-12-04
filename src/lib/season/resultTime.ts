import { ClassificationRow } from './types';

const pad = (value: number, length: number) => String(value).padStart(length, '0');

/* 5167.469 s → "1:26:07.469" (h:mm:ss.sss) */
export const formatRaceTime = (seconds: number) => {
  const millis = Math.round(seconds * 1000);
  const hours = Math.floor(millis / 3_600_000);
  const minutes = Math.floor(millis / 60_000) % 60;
  const secs = Math.floor(millis / 1000) % 60;
  return `${hours}:${pad(minutes, 2)}:${pad(secs, 2)}.${pad(millis % 1000, 3)}`;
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

/* 0.412 → "+0.412" */
export const formatLapGap = (seconds: number) => `+${formatSector(seconds)}`;

/* 12.594 → "+12.594s"; { laps: 1 } → "+1 Lap" */
export const formatGap = (gap: number | { laps: number }) => {
  if (typeof gap === 'number') return `+${gap.toFixed(3)}s`;
  return `+${gap.laps} ${gap.laps === 1 ? 'Lap' : 'Laps'}`;
};

const STATUS_LABELS = { dnf: 'DNF', dns: 'DNS', dsq: 'DSQ' } as const;

/*
 * A classification row's Time/Gap: the race time for the winner, the gap for the others,
 * DNF / DNS / DSQ for cars that didn't finish, "—" when OpenF1 has no figure
 */
export const resultTime = (row: ClassificationRow) => {
  if (row.status !== 'finished') return STATUS_LABELS[row.status];
  if (row.duration !== null) return formatRaceTime(row.duration);
  if (row.gapToLeader !== null) return formatGap(row.gapToLeader);
  return '—';
};
