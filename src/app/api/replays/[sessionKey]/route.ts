import { connection } from 'next/server';
import { committedReplayKeys, getLatestRace, getReplayTimeline } from '~/lib/data';

// A race's first build makes ~14 OpenF1 requests under a 30-a-minute limit: usually ~20 s,
// over a minute when other builds share the budget
export const maxDuration = 300;

/*
 * Every committed replay is prerendered (a file read, no OpenF1 request), so it is served like a
 * static file. The latest race's timeline is built during the build too when it isn't committed
 * yet; any other on its first request. The
 * build keeps a route handler's response only for a status under 400 or a 404: anything else
 * (a 409 or a failure) makes the whole route dynamic for the deployment. So the latest race is
 * listed only once its timeline has built (the prerender then reads it from the build's fetch
 * cache), else "0", a 404, since Cache Components needs at least one key. If the latest race
 * can't be looked up at all, the build fails like the pages do and the last deployment stays.
 */
export const generateStaticParams = async () => {
  const committed = committedReplayKeys();
  const latest = await getLatestRace();
  const built = latest !== null && (await getReplayTimeline(latest.sessionKey)).ok;
  const keys = new Set([...committed, built ? latest.sessionKey : 0]);
  return [...keys].map(sessionKey => ({ sessionKey: String(sessionKey) }));
};

const MESSAGES = {
  'not-found': 'No race with this session key.',
  'not-finished': "This race hasn't finished yet.",
  unavailable: "This race's data isn't complete enough to replay yet.",
  failed: "Couldn't build this replay right now. Try again in a minute."
};

// A real key, as OpenF1 writes it. A padded key would store a race again under a new URL, and no
// race has 8 or more digits: both are 404s without asking for a timeline
const SESSION_KEY = /^[1-9]\d{0,6}$/;

const STATUS = { 'not-found': 404, 'not-finished': 409, unavailable: 409, failed: 503 };

/*
 * A race's replay timeline: 404 for unknown races, 409 for races that can't be replayed (yet),
 * 503 when OpenF1 failed or was too slow this time (never stored). The lookups set the
 * response's lifetime: `hours` for a timeline while its result may change (3 days after the
 * race) or, at any age, one built without weather or pit stops; `max` after; `minutes` for a 404
 * or 409. A 409 unavailable is kept for `hours` from 3 days after the race and for `weeks` from 4:
 * the race lookup it shares the lifetime with stays `hours` for a day longer
 * (`cachedResultMayChange`).
 */
export const GET = async (
  _request: Request,
  { params }: RouteContext<'/api/replays/[sessionKey]'>
) => {
  const { sessionKey } = await params;
  const result = SESSION_KEY.test(sessionKey)
    ? await getReplayTimeline(Number(sessionKey))
    : ({ ok: false, reason: 'not-found' } as const);
  if (result.ok) return Response.json(result.timeline);
  // A failure mustn't be kept as this URL's response, so it stops the ISR render: nothing is
  // stored, a stale timeline keeps being served, and a key never built gets a 500
  if (result.reason === 'failed') await connection();
  return Response.json(
    { reason: result.reason, message: MESSAGES[result.reason] },
    { status: STATUS[result.reason] }
  );
};
