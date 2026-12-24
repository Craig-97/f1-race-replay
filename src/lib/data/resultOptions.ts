import { Race } from '~/lib/season';

export interface RaceResultOptions {
  sessionKey: number;
  /* The race's end (ISO) */
  endsAt: string;
  /* The session that set the grid; null for none */
  qualifyingKey: number | null;
}

/* What a race's results are asked for by. Only these fields, so every caller shares one entry */
export const resultOptions = ({ sessionKey, endsAt, qualifyingKey }: Race): RaceResultOptions => ({
  sessionKey,
  endsAt,
  qualifyingKey
});
