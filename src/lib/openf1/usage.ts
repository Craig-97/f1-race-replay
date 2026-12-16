import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';

interface Usage {
  scope: string;
  key: string | number;
  requests: number;
  retries: number;
  rateLimited: number;
  /* Response bodies as decoded text (characters, so about bytes for JSON), not gzipped transfer */
  bytes: number;
}

interface MeasureOptions<T> {
  /* What is being filled, e.g. "timeline" or "season" */
  scope: string;
  /* Which one: a session key, a year, a race slug */
  key: string | number;
  /* How a successful fill ended; "ok" when not given. A thrown error is "error". */
  outcome?: (value: T) => string;
}

const storage = new AsyncLocalStorage<Usage>();

/*
 * Runs `work` with its own OpenF1 usage counter, then logs one `OpenF1 usage` line if it sent
 * any request. Counters don't nest: a measured fill inside another counts only for itself.
 * The result or error passes through unchanged.
 */
export const measureOpenF1Usage = async <T>(
  work: () => Promise<T>,
  { scope, key, outcome = () => 'ok' }: MeasureOptions<T>
): Promise<T> => {
  const usage: Usage = { scope, key, requests: 0, retries: 0, rateLimited: 0, bytes: 0 };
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

  let value: T;
  try {
    value = await storage.run(usage, work);
  } catch (error) {
    log('error');
    throw error;
  }
  log(outcome(value));
  return value;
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
