import { useQuery, UseQueryResult } from '@tanstack/react-query';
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

/* A race's decoded replay timeline from our route handler, and where loading it has got to */
export const useReplayTimeline = (sessionKey: number) => {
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
