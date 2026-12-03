import { connection } from 'next/server';
import { getLatestRace, getReplayTimeline } from '~/lib/data';

// A race's first build makes ~13 OpenF1 requests under a 30-a-minute limit: usually ~20 s,
// over a minute when other builds share the budget
export const maxDuration = 300;

/* The latest race's timeline is built during the build; others on their first request */
export const generateStaticParams = async () => {
  const latest = await getLatestRace();
  return latest ? [{ sessionKey: String(latest.sessionKey) }] : [];
};

const MESSAGES = {
  'not-found': 'No race with this session key.',
  'not-finished': "This race hasn't finished yet.",
  unavailable: "This race's data isn't complete enough to replay yet.",
  failed: "Couldn't build this replay right now. Try again in a minute."
};

const STATUS = { 'not-found': 404, 'not-finished': 409, unavailable: 409, failed: 503 };

/*
 * A race's replay timeline: 404 for unknown races, 409 for races that can't be replayed (yet),
 * 503 when OpenF1 failed or was too slow this time (the client retries)
 */
export const GET = async (
  _request: Request,
  { params }: RouteContext<'/api/replays/[sessionKey]'>
) => {
  const { sessionKey } = await params;
  const result = /^\d+$/.test(sessionKey)
    ? await getReplayTimeline(Number(sessionKey))
    : ({ ok: false, reason: 'not-found' } as const);
  if (result.ok) return Response.json(result.timeline);
  // A failure mustn't be kept as this URL's response: render it per request instead (in a
  // prerender this stops it, and the request-time render tries the build again)
  if (result.reason === 'failed') await connection();
  return Response.json(
    { reason: result.reason, message: MESSAGES[result.reason] },
    { status: STATUS[result.reason] }
  );
};
