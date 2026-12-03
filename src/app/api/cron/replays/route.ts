import { timingSafeEqual } from 'node:crypto';
import { prebuildReplays } from '~/lib/cron/prebuildReplays';
import { getSeason, getSeasonYears } from '~/lib/data';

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

/* Every finished race's session key, newest first */
const finishedRaces = async () => {
  const years = await getSeasonYears();
  const seasons = await Promise.all(years.map(year => getSeason(year)));
  return seasons
    .flat()
    .filter(race => race.status === 'finished')
    .toSorted((a, b) => Date.parse(b.endsAt) - Date.parse(a.endsAt))
    .map(race => race.sessionKey);
};

/*
 * Daily (vercel.json `crons`): builds the newest finished races' replays that aren't cached yet,
 * one at a time and within OpenF1's limits, so visitors rarely wait for a first build
 */
export const GET = async (request: Request) => {
  // Reading the request first also keeps this handler out of the build's prerendering
  if (!isAuthorised(request)) return new Response('Unauthorized', { status: 401 });
  const started = Date.now();

  const summary = await prebuildReplays({
    sessionKeys: await finishedRaces(),
    origin: new URL(request.url).origin,
    deadline: started + maxDuration * 1000 - MARGIN_MS
  });
  console.log('Replay pre-build', JSON.stringify(summary));
  return Response.json(summary);
};
