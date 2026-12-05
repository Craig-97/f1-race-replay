import { preload } from 'react-dom';
import { useQuery, UseQueryResult } from '@tanstack/react-query';
import { ROUTES } from '~/constants';
import { DecodedTimeline } from '~/lib/replay';
import { isRetryable, ReplayRequestError, replayTimelineQuery } from '~/lib/replay/query';

/*
 * - `loading`: the first request is running (a cold build can take a minute)
 * - `retrying`: a request failed in a way that may pass, and another is due or running
 * - `error`: gave up; `refetch` tries again
 * - `ready`: `timeline` is set
 */
export type ReplayTimelinePhase = 'loading' | 'retrying' | 'error' | 'ready';

const phaseOf = ({
  data,
  error,
  failureReason,
  fetchStatus
}: UseQueryResult<DecodedTimeline>): ReplayTimelinePhase => {
  if (data) return 'ready';
  if (error) return 'error';
  if (fetchStatus !== 'idle' && isRetryable(failureReason)) return 'retrying';
  return 'loading';
};

/*
 * Starts the browser downloading a race's timeline ahead of the query's fetch, which has the same
 * URL and mode and so is handed this response. Asking again for the same race does nothing.
 */
export const preloadReplayTimeline = (sessionKey: number) =>
  preload(ROUTES.replayTimeline(sessionKey), { as: 'fetch', crossOrigin: 'anonymous' });

/* A race's decoded replay timeline from our route handler, and where loading it has got to */
export const useReplayTimeline = (sessionKey: number) => {
  // From a replay page's server render, the download starts with its HTML rather than after
  // hydration. Asked for here, never by a Server Component: its preload would travel in the
  // page's RSC payload, so a link merely prefetching the page would download the timeline
  preloadReplayTimeline(sessionKey);
  const query = useQuery(replayTimelineQuery(sessionKey));
  const reason = query.error ?? query.failureReason;
  return {
    timeline: query.data,
    phase: phaseOf(query),
    /* Why the last request failed, for the retrying and error copy */
    errorKind: reason instanceof ReplayRequestError ? reason.kind : undefined,
    refetch: query.refetch
  };
};
