import { queryOptions } from '@tanstack/react-query';
import { ROUTES } from '~/constants';
import { decodeTimeline } from './decode';
import { REPLAY_VERSION, ReplayTimeline } from './types';

/*
 * The browser's side of the replay route handler. Kept out of the `~/lib/replay` barrel, which
 * the server's data layer imports, so TanStack Query stays out of the server's replay modules.
 */

/*
 * Why a timeline didn't load:
 * - `not-found`: no such race (404)
 * - `not-replayable`: not finished, or OpenF1's data is incomplete (409)
 * - `building`: the first build failed or ran out of time (5xx; ISR can only answer 500), or we
 *   were told to slow down (429)
 * - `network`: the request or its body didn't arrive
 * - `version`: the payload is a shape this player doesn't read
 * - `rejected`: refused for a reason we don't expect (any other 4xx)
 */
export type ReplayErrorKind =
  'not-found' | 'not-replayable' | 'building' | 'network' | 'version' | 'rejected';

export class ReplayRequestError extends Error {
  readonly kind: ReplayErrorKind;

  constructor(kind: ReplayErrorKind) {
    super(`Replay timeline request failed: ${kind}`);
    this.name = 'ReplayRequestError';
    this.kind = kind;
  }
}

const kindOfStatus = (status: number): ReplayErrorKind => {
  if (status === 404) return 'not-found';
  if (status === 409) return 'not-replayable';
  if (status === 429 || status >= 500) return 'building';
  // Other 4xx won't change on a retry
  return 'rejected';
};

const fetchReplayTimeline = async (sessionKey: number) => {
  // No timeout: a cold build takes 15-60 s
  const response = await fetch(ROUTES.replayTimeline(sessionKey)).catch(() => {
    throw new ReplayRequestError('network');
  });
  if (!response.ok) throw new ReplayRequestError(kindOfStatus(response.status));
  const timeline: ReplayTimeline = await response.json().catch(() => {
    throw new ReplayRequestError('network');
  });
  if (timeline?.version !== REPLAY_VERSION) throw new ReplayRequestError('version');
  return decodeTimeline(timeline);
};

/*
 * A busy or failed build may work a little later: retry twice over 2 minutes. A failure is never
 * cached, so each retry starts a whole build again (its OpenF1 requests bounded per fill on the
 * server); an outage rarely clears in seconds, so the second waits longer.
 */
const RETRY_DELAYS = [30_000, 90_000];

/*
 * Worth asking again: the build failed, we were told to slow down, or the connection dropped.
 * 404, 409, other 4xx and a version mismatch won't change within the visit.
 */
export const isRetryable = (error: unknown) =>
  error instanceof ReplayRequestError && (error.kind === 'building' || error.kind === 'network');

/*
 * A race's decoded timeline, shared by the player (`useReplayTimeline`) and hover prefetches.
 * A finished race never changes, so it never goes stale; it stays in memory 10 minutes after
 * the last player using it unmounts, so going back to a race doesn't download it again.
 */
export const replayTimelineQuery = (sessionKey: number) =>
  queryOptions({
    queryKey: ['replay', sessionKey],
    queryFn: () => fetchReplayTimeline(sessionKey),
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    retry: (failureCount, error) => failureCount < RETRY_DELAYS.length && isRetryable(error),
    retryDelay: failureCount => RETRY_DELAYS[failureCount] ?? RETRY_DELAYS.at(-1)!
  });
