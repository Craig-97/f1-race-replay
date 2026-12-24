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

// Older seasons' races are built from OpenF1 again, which bounds what the repository holds
const RACE_DATA_SEASONS = 3;

/* Every finished season, newest first */
export const finishedSeasons = () =>
  Object.keys(committed)
    .map(Number)
    .toSorted((a, b) => b - a);

/*
 * The seasons whose races are committed in src/data/races, newest first: the last three that are
 * finished. A season that ends joins them and the oldest leaves (`npm run data:races`).
 */
export const raceDataSeasons = () => finishedSeasons().slice(0, RACE_DATA_SEASONS);
