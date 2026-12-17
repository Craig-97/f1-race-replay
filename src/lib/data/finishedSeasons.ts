import 'server-only';
import { Race } from '~/lib/season';
import seasons from '~/data/seasons.json';

// JSON imports type unions as plain strings; the generator writes `Race` values
const committed = seasons as unknown as Partial<Record<string, Race[]>>;

/*
 * A finished season's races from src/data/seasons.json, or undefined for a year not in it (a
 * season still running, or one `npm run data:seasons` hasn't written yet). The script writes only
 * seasons where no race can change any more (`seasonIsFinal`), so they need no OpenF1 request and
 * no cache.
 */
export const getFinishedSeason = (year: number) => committed[year];
