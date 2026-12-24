import { timingSafeEqual } from 'node:crypto';
import { prebuildReplays, PrebuildSummary } from '~/lib/cron/prebuildReplays';
import { getSeason, getSeasonYears } from '~/lib/data';
import { replaySessions } from '~/lib/season';

// Vercel stops the function here; the run plans to finish 10 s before
export const maxDuration = 300;
const MARGIN_MS = 10_000;

/* Only Vercel Cron, which sends `Authorization: Bearer <CRON_SECRET>`; nobody without the secret */
const isAuthorised = (request: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(request.headers.get('authorization') ?? '');
  return given.length === expected.length && timingSafeEqual(given, expected);
};

/* Every finished race's, sprint's and qualifying session's key, newest first */
const finishedRaces = async () => {
  const years = await getSeasonYears();
  const seasons = await Promise.all(years.map(year => getSeason(year)));
  return seasons
    .flat()
    .flatMap(replaySessions)
    .map(({ race }) => race)
    .filter(race => race.status === 'finished')
    .toSorted((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt))
    .map(race => race.sessionKey);
};

/*
 * Daily (vercel.json `crons`): builds the newest finished sessions' replays that aren't cached yet,
 * one at a time and within OpenF1's limits, so visitors rarely wait for a first build. 503 when
 * the races can't be listed (OpenF1 down for the season lookup); the summary is logged either way.
 */
export const GET = async (request: Request) => {
  // Reading the request first also keeps this handler out of the build's prerendering
  if (!isAuthorised(request)) return new Response('Unauthorized', { status: 401 });
  const started = Date.now();

  let sessionKeys: number[];
  try {
    sessionKeys = await finishedRaces();
  } catch (error) {
    console.error('Replay pre-build failed', error);
    const summary: PrebuildSummary = { built: [], cached: [], skipped: [], stopped: 'seasons' };
    console.log('Replay pre-build', JSON.stringify(summary));
    return Response.json(summary, { status: 503 });
  }

  const summary = await prebuildReplays({
    sessionKeys,
    deadline: started + maxDuration * 1000 - MARGIN_MS
  });
  console.log('Replay pre-build', JSON.stringify(summary));
  return Response.json(summary);
};
