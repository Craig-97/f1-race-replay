import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';

/*
 * Retries of failures one fill may spend in all, on top of each request's first try. Cancelling at
 * the fill's end already stops an outage after a required request's 4 tries; this bounds one that
 * spreads over many requests. Room for the optional weather and pit stops to fail (3 each) and
 * still leave the required requests some.
 */
const RETRY_BUDGET = 12;
/*
 * How long a fill's requests may run, from the `measureOpenF1Usage` call, before they're
 * cancelled: under Next's build-time fill timeout (90% of `staticPageGenerationTimeout`, 162 s)
 * when the measured work starts the fill, and under the replay route's 300 s `maxDuration`
 */
const DEADLINE_MS = 150_000;

interface Usage {
  scope: string;
  key: string | number;
  requests: number;
  retries: number;
  rateLimited: number;
  /* Response bodies as decoded text (characters, so about bytes for JSON), not gzipped transfer */
  bytes: number;
  retriesLeft: number;
  /* Aborts when the fill ends or reaches its deadline */
  signal: AbortSignal;
}

interface MeasureOptions<T> {
  /* What is being filled, e.g. "timeline" or "season" */
  scope: string;
  /* Which one: a session key, a year, a race slug */
  key: string | number;
  /* How a successful fill ended; "ok" when not given. A thrown error is "error". */
  outcome?: (value: T) => string;
  /* Retries the whole fill may spend; 12 when not given */
  retryBudget?: number;
  /* Milliseconds before the fill's requests are cancelled; 150 s when not given */
  deadline?: number;
}

const storage = new AsyncLocalStorage<Usage>();

/*
 * Runs `work` as one fill with its own OpenF1 usage counter, then logs one `OpenF1 usage` line if
 * it sent any request. The fill also bounds its requests (see `client.ts`): it spends at most
 * `retryBudget` retries in all, and when it ends or reaches its deadline, its requests still
 * queued are dropped and those in flight aborted. Fills don't nest: a measured fill inside another
 * counts, and is bounded, only for itself. The result or error passes through unchanged.
 */
export const measureOpenF1Usage = async <T>(
  work: () => Promise<T>,
  {
    scope,
    key,
    outcome = () => 'ok',
    retryBudget = RETRY_BUDGET,
    deadline = DEADLINE_MS
  }: MeasureOptions<T>
): Promise<T> => {
  const controller = new AbortController();
  const usage: Usage = {
    scope,
    key,
    requests: 0,
    retries: 0,
    rateLimited: 0,
    bytes: 0,
    retriesLeft: retryBudget,
    signal: controller.signal
  };
  const started = performance.now();
  const log = (result: string) => {
    if (usage.requests === 0) return;
    console.log(
      'OpenF1 usage',
      JSON.stringify({
        scope,
        key,
        outcome: result,
        ms: Math.round(performance.now() - started),
        requests: usage.requests,
        retries: usage.retries,
        rateLimited: usage.rateLimited,
        kb: Math.round(usage.bytes / 1024)
      })
    );
  };

  const timer = setTimeout(
    () => controller.abort(new Error(`${scope} ${key} ran past its ${deadline / 1000} s deadline`)),
    deadline
  );
  let value: T;
  try {
    value = await storage.run(usage, work);
  } catch (error) {
    log('error');
    throw error;
  } finally {
    clearTimeout(timer);
    controller.abort(new Error(`${scope} ${key} ended`));
  }
  log(outcome(value));
  return value;
};

/*
 * The current fill's cancellation signal and retry budget, if a request runs inside one.
 * `takeRetry` spends one retry and says whether there was one to spend.
 */
export const currentOpenF1Fill = () => {
  const usage = storage.getStore();
  if (!usage) return undefined;
  return {
    signal: usage.signal,
    takeRetry: () => {
      if (usage.retriesLeft <= 0) return false;
      usage.retriesLeft--;
      return true;
    }
  };
};

/*
 * Records one request attempt in the current measurement, if any: a retry when it isn't the
 * first, its body size, and a 429 (which also warns, measured or not)
 */
export const recordOpenF1Attempt = ({
  endpoint,
  attempt,
  status,
  retryAfter,
  bytes
}: {
  endpoint: string;
  /* 0 for the first try */
  attempt: number;
  /* Absent when the request failed before a response */
  status?: number;
  retryAfter?: string | null;
  /* The decoded body's length */
  bytes?: number;
}) => {
  const usage = storage.getStore();
  if (usage) {
    usage.requests++;
    if (attempt > 0) usage.retries++;
    if (status === 429) usage.rateLimited++;
    usage.bytes += bytes ?? 0;
  }
  if (status === 429) {
    console.warn(
      'OpenF1 rate limited',
      JSON.stringify({
        scope: usage?.scope,
        key: usage?.key,
        endpoint,
        attempt: attempt + 1,
        retryAfter: retryAfter ?? null
      })
    );
  }
};
